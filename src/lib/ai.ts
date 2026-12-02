import type AnthropicType from '@anthropic-ai/sdk';

import { ASSETS, ASSET_MAP, NEWS } from '@/data/assets';
import { analyze, generateCandles } from '@/lib/market';
import { productsValue, computePortfolio, useApp } from '@/store/app';
import { usePrices } from '@/store/prices';
import { fmt } from '@/theme';

// Load the SDK's CommonJS build explicitly. Its ESM build (.mjs) has circular imports that Metro
// can evaluate out of order ("Cannot access 'BETA_BROWSER_MEMBER_NAME_VALUES' before initialization").
// `require` selects the "require" export condition even without the metro.config.js override.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Anthropic: typeof AnthropicType = require('@anthropic-ai/sdk').default ?? require('@anthropic-ai/sdk');

/** Every AI check looks back over the last 1 month (30 days of 8-hour candles). */
export const LOOKBACK_DAYS = 30;
const MONTH_MS = LOOKBACK_DAYS * 86400e3;

export function monthCheck(sym: string, price: number) {
  const candles = generateCandles(sym, '1M', price);
  const sig = analyze(candles, 3);
  const first = candles[0].o;
  return {
    sig,
    change: ((price - first) / first) * 100,
    high: Math.max(...candles.map((c) => c.h)),
    low: Math.min(...candles.map((c) => c.l)),
  };
}

/** The user's own activity in the last 30 days (orders, realised P&L, fees). */
export function monthActivity(now = Date.now()) {
  const txns = useApp.getState().txns.filter((t) => now - t.t <= MONTH_MS);
  const trades = txns.filter((t) => t.kind === 'buy' || t.kind === 'sell' || t.kind === 'fno');
  const closed = txns.filter((t) => t.pnl != null);
  const realised = closed.reduce((s, t) => s + (t.pnl ?? 0), 0);
  const wins = closed.filter((t) => (t.pnl ?? 0) > 0).length;
  const fees = -txns.filter((t) => t.kind === 'fee').reduce((s, t) => s + t.amount, 0);
  const bySym: Record<string, number> = {};
  for (const t of trades) if (t.symbol) bySym[t.symbol] = (bySym[t.symbol] ?? 0) + 1;
  const most = Object.entries(bySym).sort((a, b) => b[1] - a[1])[0];
  return { trades: trades.length, closed: closed.length, realised, winRate: closed.length ? wins / closed.length : 0, fees, most: most?.[0] };
}

function monthLine(sym: string, price: number, open?: number) {
  const m = monthCheck(sym, price);
  const day = open ? `, day ${fmt.pct(((price - open) / open) * 100)}` : '';
  return `${fmt.price(price)}${day}, 1M ${fmt.pct(m.change)} (range ${fmt.price(m.low)}-${fmt.price(m.high)}), signal ${m.sig.label} (${m.sig.score}), RSI ${m.sig.rsi.toFixed(0)}, trend ${m.sig.trend}, support ${fmt.price(m.sig.support)}, resistance ${fmt.price(m.sig.resistance)}, vol ${m.sig.volatility.toFixed(0)}%`;
}

export const MODEL = 'claude-opus-5-5';

export interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

const SYSTEM = `You are TradeX AI, a trading copilot inside a paper-trading app.
- The user trades a simulated account; prices in the context are live simulated quotes.
- Be concise and mobile-friendly: short paragraphs, bullet points, numbers with units.
- When giving trade ideas include entry, stop-loss, take-profit and position size as % of equity, and the main risk.
- Base answers on the provided market context. All technicals and stats cover the last 1 month (30 days); say so when you cite them. If something is not in the context, say so.
- This is educational, not financial advice; mention that once briefly when you suggest a trade.`;

/** Snapshot of the account + market that is sent with every AI request. */
export function buildContext(focus?: string) {
  const { prices, open } = usePrices.getState();
  const app = useApp.getState();
  const pf = computePortfolio(app.holdings, prices, open, app.cash, productsValue(app, prices, Date.now()).total);
  const lines: string[] = [];
  lines.push(`Account: equity ${fmt.usd(pf.equity)}, cash ${fmt.usd(app.cash)}, invested ${fmt.usd(pf.value)}, unrealised P&L ${fmt.signedUsd(pf.pnl)} (${fmt.pct(pf.pnlPct)}), today ${fmt.signedUsd(pf.dayPnl)}, realised ${fmt.signedUsd(app.realized)}.`);
  lines.push('Positions:');
  for (const r of pf.rows) {
    lines.push(`- ${r.symbol}: qty ${fmt.qty(r.qty)}, avg ${fmt.price(r.avg)}, now ${fmt.price(r.price)}, P&L ${fmt.pct(r.pnlPct)}, weight ${((r.value / pf.equity) * 100).toFixed(1)}%${r.sl ? `, SL ${fmt.price(r.sl)}` : ''}${r.tp ? `, TP ${fmt.price(r.tp)}` : ''}`);
  }
  const open_ = app.orders.filter((o) => o.status === 'open');
  if (open_.length) lines.push(`Open orders: ${open_.map((o) => `${o.side} ${o.qty} ${o.symbol} ${o.type} @ ${o.limitPrice ?? o.stopPrice}`).join('; ')}`);
  const syms = new Set<string>([...(focus ? [focus] : []), ...pf.rows.map((r) => r.symbol), ...app.watchlist]);
  const act = monthActivity();
  lines.push(`Last 30 days activity: ${act.trades} trades, ${act.closed} closed, realised ${fmt.signedUsd(act.realised)}, win rate ${(act.winRate * 100).toFixed(0)}%, fees ${fmt.usd(act.fees)}${act.most ? `, most traded ${act.most}` : ''}.`);
  lines.push('Market (price, day %, last-1-month return/range and technicals):');
  for (const s of syms) {
    const a = ASSET_MAP[s];
    if (!a) continue;
    lines.push(`- ${s} (${a.name}, ${a.cls}): ${monthLine(s, prices[s], open[s])}`);
  }
  lines.push('Headlines: ' + NEWS.slice(0, 6).map((n) => `[${n.sentiment}] ${n.title} (${n.symbols.join(',')})`).join(' | '));
  return lines.join('\n');
}

export function getApiKey() {
  return useApp.getState().settings.apiKey.trim() || process.env.EXPO_PUBLIC_ANTHROPIC_API_KEY || '';
}

export async function askClaude(history: ChatMsg[], focus?: string): Promise<string> {
  const apiKey = getApiKey();
  if (!apiKey) return localAnalyst(history.at(-1)?.content ?? '', focus);

  // NOTE: calling the API straight from the device exposes the key to anyone with the app binary.
  // Fine for a personal/dev build; for production route this through your own backend.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const messages: AnthropicType.Beta.BetaMessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));
  const last = messages.at(-1);
  if (last && last.role === 'user') {
    messages[messages.length - 1] = { role: 'user', content: `<market_context>\n${buildContext(focus)}\n</market_context>\n\n${last.content}` };
  }
  try {
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: useApp.getState().settings.aiEffort },
      system: SYSTEM,
      messages,
    });
    if (res.stop_reason === 'refusal') return "I can't help with that request. Try asking about a specific asset, your portfolio, or a strategy.";
    const text = res.content
      .filter((b): b is AnthropicType.Beta.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();
    return text || '(No answer returned)';
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return 'Your Claude API key was rejected. Update it in Profile -> Settings.';
    if (e instanceof Anthropic.RateLimitError) return 'Rate limited by the AI service - please try again in a moment.';
    if (e instanceof Anthropic.APIError) return `AI service error (${e.status ?? 'network'}). Falling back to offline analysis:\n\n${localAnalyst(history.at(-1)?.content ?? '', focus)}`;
    return `Could not reach the AI service. Offline analysis:\n\n${localAnalyst(history.at(-1)?.content ?? '', focus)}`;
  }
}

/* ------------------------ Offline analyst (no key) ------------------------ */

function findSymbols(q: string) {
  const up = q.toUpperCase();
  return ASSETS.filter((a) => new RegExp(`\\b${a.symbol}\\b`).test(up) || up.includes(a.name.toUpperCase().split(' ')[0])).map((a) => a.symbol);
}

export function assetBrief(sym: string) {
  const p = usePrices.getState().prices[sym];
  const m = monthCheck(sym, p);
  const sig = m.sig;
  const a = ASSET_MAP[sym];
  const stop = Math.max(sig.support * 0.99, p * (1 - sig.volatility / 100 / 4));
  const lines = [
    `**${a.name} (${sym})** - ${fmt.price(p)}`,
    `Signal: **${sig.label}** (score ${sig.score}, confidence ${(sig.confidence * 100).toFixed(0)}%)`,
    `Last 1 month: ${fmt.pct(m.change)} | range ${fmt.price(m.low)} - ${fmt.price(m.high)}`,
    `Trend: ${sig.trend} | RSI ${sig.rsi.toFixed(0)} | Volatility ${sig.volatility.toFixed(0)}% annualised`,
    `Support ${fmt.price(sig.support)} | Resistance ${fmt.price(sig.resistance)}`,
    '',
    ...sig.reasons.slice(0, 4).map((r) => `- ${r.text}`),
  ];
  if (sig.score >= 15) {
    lines.push('', `Idea: buy near ${fmt.price(p)}, stop ${fmt.price(stop)}, target ${fmt.price(Math.max(sig.resistance, sig.targetUp))}. Risk no more than 1-2% of equity.`);
  } else if (sig.score <= -15) {
    lines.push('', `Idea: avoid new longs; if holding, consider a stop near ${fmt.price(stop)} or trimming into strength near ${fmt.price(sig.resistance)}.`);
  } else {
    lines.push('', `Idea: wait for a break above ${fmt.price(sig.resistance)} or a test of ${fmt.price(sig.support)} before acting.`);
  }
  return lines.join('\n');
}

export function portfolioHealth() {
  const { prices, open } = usePrices.getState();
  const app = useApp.getState();
  const pf = computePortfolio(app.holdings, prices, open, app.cash, productsValue(app, prices, Date.now()).total);
  const weights = pf.rows.map((r) => r.value / pf.equity);
  const hhi = weights.reduce((s, w) => s + w * w, 0);
  const cashPct = app.cash / pf.equity;
  const classes = new Set(pf.rows.map((r) => ASSET_MAP[r.symbol]?.cls));
  const crypto = pf.rows.filter((r) => ASSET_MAP[r.symbol]?.cls === 'crypto').reduce((s, r) => s + r.value, 0) / pf.equity;
  const unprotected = pf.rows.filter((r) => !r.sl).length;
  let score = 100;
  const tips: string[] = [];
  if (hhi > 0.25) {
    score -= 20;
    tips.push(`Concentrated: top position is ${((weights[0] ?? 0) * 100).toFixed(0)}% of equity. Consider capping single names at 15-20%.`);
  }
  if (classes.size < 3) {
    score -= 15;
    tips.push('Few asset classes - add bonds/ETFs, commodities or FX to diversify.');
  }
  if (crypto > 0.3) {
    score -= 15;
    tips.push(`Crypto is ${(crypto * 100).toFixed(0)}% of equity - high volatility exposure.`);
  }
  if (cashPct < 0.05) {
    score -= 10;
    tips.push('Cash buffer under 5% - limited dry powder for dips.');
  } else if (cashPct > 0.6) {
    score -= 10;
    tips.push(`${(cashPct * 100).toFixed(0)}% in cash - consider a SIP to deploy gradually.`);
  }
  if (unprotected > 0) {
    score -= Math.min(20, unprotected * 4);
    tips.push(`${unprotected} position(s) have no stop-loss. Set protective stops from the Portfolio tab.`);
  }
  const act = monthActivity();
  if (act.closed >= 3 && act.winRate < 0.4) {
    score -= 10;
    tips.push(`Last 30 days: only ${(act.winRate * 100).toFixed(0)}% of ${act.closed} closed trades were winners (${fmt.signedUsd(act.realised)}). Tighten entries and stops.`);
  }
  if (act.trades > 40) {
    score -= 5;
    tips.push(`${act.trades} trades in 30 days - overtrading raises fees (${fmt.usd(act.fees)} paid).`);
  }
  if (!tips.length) tips.push('Well balanced. Keep position sizes disciplined and review stops weekly.');
  return { score: Math.max(5, score), tips, pf, act };
}

export function topIdeas(n = 6) {
  const { prices } = usePrices.getState();
  return ASSETS.filter((a) => a.cls !== 'index')
    .map((a) => ({ asset: a, sig: monthCheck(a.symbol, prices[a.symbol]).sig }))
    .sort((x, y) => Math.abs(y.sig.score) - Math.abs(x.sig.score))
    .slice(0, n);
}

export function localAnalyst(q: string, focus?: string): string {
  const syms = findSymbols(q);
  if (focus && !syms.length) syms.push(focus);
  const lq = q.toLowerCase();
  const header = '_Offline analyst (add a Claude API key in Settings for full AI answers)_\n\n';
  if (/portfolio|holdings|risk|diversif|health|allocation/.test(lq)) {
    const h = portfolioHealth();
    return (
      header +
      `**Portfolio health: ${h.score}/100**\nEquity ${fmt.usd(h.pf.equity)} | Unrealised ${fmt.signedUsd(h.pf.pnl)} (${fmt.pct(h.pf.pnlPct)})\n` +
      `Last 30 days: ${h.act.trades} trades, realised ${fmt.signedUsd(h.act.realised)}, win rate ${(h.act.winRate * 100).toFixed(0)}%\n\n` +
      h.tips.map((t) => `- ${t}`).join('\n') +
      '\n\nBest/worst: ' +
      [...h.pf.rows].sort((a, b) => b.pnlPct - a.pnlPct).filter((_, i, arr) => i === 0 || i === arr.length - 1).map((r) => `${r.symbol} ${fmt.pct(r.pnlPct)}`).join(' / ')
    );
  }
  if (syms.length) return header + syms.slice(0, 3).map(assetBrief).join('\n\n---\n\n') + '\n\n_Educational only, not financial advice._';
  if (/idea|buy|opportun|best|pick|signal|scan/.test(lq)) {
    return (
      header +
      '**Strongest signals right now (last 1 month):**\n' +
      topIdeas().map((x) => `- ${x.asset.symbol}: ${x.sig.label} (${x.sig.score}), RSI ${x.sig.rsi.toFixed(0)}, trend ${x.sig.trend}`).join('\n') +
      '\n\nAsk me about any symbol for entry/stop/target levels.'
    );
  }
  if (/rsi|macd|bollinger|indicator|moving average|ema|sma/.test(lq)) {
    return (
      header +
      '- **RSI**: momentum 0-100. <30 oversold, >70 overbought.\n- **MACD**: 12/26 EMA difference vs 9 EMA signal; crossovers flag momentum shifts.\n- **Bollinger Bands**: 20-SMA +/- 2 std dev; price outside the bands is stretched.\n- **SMA/EMA**: trend filters - price above a rising average is bullish.\n\nToggle all of these on any chart from the asset screen.'
    );
  }
  if (/stop|position size|risk per trade|money management/.test(lq)) {
    return header + 'Position size = (equity x risk%) / (entry - stop).\nExample: $100k equity, 1% risk, entry 100, stop 95 -> $1,000 / $5 = 200 shares.\nUse the Calculator in Profile -> Tools to compute it instantly.';
  }
  return header + "I can analyse any symbol (e.g. 'Analyse NVDA'), review your portfolio risk, scan for trade ideas, or explain indicators. What would you like?";
}
