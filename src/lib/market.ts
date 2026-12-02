import { ASSET_MAP, type Asset } from '@/data/assets';

export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export type Timeframe = '1D' | '1W' | '1M' | '3M' | '1Y' | '5Y';
export const TIMEFRAMES: Timeframe[] = ['1D', '1W', '1M', '3M', '1Y', '5Y'];

const TF: Record<Timeframe, { count: number; stepMs: number; volScale: number }> = {
  '1D': { count: 78, stepMs: 5 * 60e3, volScale: Math.sqrt(1 / 78) },
  '1W': { count: 84, stepMs: 2 * 3600e3, volScale: Math.sqrt(1 / 4) },
  '1M': { count: 90, stepMs: 8 * 3600e3, volScale: Math.sqrt(1 / 3) },
  '3M': { count: 90, stepMs: 24 * 3600e3, volScale: 1 },
  '1Y': { count: 104, stepMs: 3.5 * 24 * 3600e3, volScale: Math.sqrt(3.5) },
  '5Y': { count: 120, stepMs: 15 * 24 * 3600e3, volScale: Math.sqrt(15) },
};

/** Deterministic PRNG so a symbol's history is stable across renders. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

function gauss(r: () => number) {
  const u = Math.max(r(), 1e-9);
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Generates candles that END at `lastPrice`, walking backwards in time with a
 * seeded random walk plus a gentle regime drift so charts look realistic.
 */
export function generateCandles(symbol: string, tf: Timeframe, lastPrice: number, now = Date.now()): Candle[] {
  const asset = ASSET_MAP[symbol];
  const { count, stepMs, volScale } = TF[tf];
  const r = rng(hash(symbol + tf));
  const vol = (asset?.vol ?? 0.02) * volScale;
  const drift = (r() - 0.45) * vol * 0.35;
  const closes: number[] = new Array(count);
  closes[count - 1] = lastPrice;
  for (let i = count - 2; i >= 0; i--) {
    const shock = gauss(r) * vol;
    closes[i] = Math.max(closes[i + 1] / Math.exp(drift + shock), lastPrice * 0.02);
  }
  const baseVol = (asset?.cap ? asset.cap / 5e4 : 1e6) * (0.6 + r());
  const out: Candle[] = [];
  for (let i = 0; i < count; i++) {
    const c = closes[i];
    const o = i === 0 ? c * (1 + gauss(r) * vol * 0.3) : closes[i - 1];
    const span = Math.abs(gauss(r)) * vol * 0.6 * c;
    const h = Math.max(o, c) + span * r();
    const l = Math.min(o, c) - span * r();
    const v = baseVol * (0.4 + r() * 1.2) * (1 + Math.abs(c - o) / (c * vol + 1e-9) * 0.3);
    out.push({ t: now - (count - 1 - i) * stepMs, o, h, l, c, v });
  }
  return out;
}

/** One live tick: geometric Brownian step scaled to ~1 second. */
export function nextPrice(asset: Asset, price: number) {
  const perTick = asset.vol / Math.sqrt(23400) * 2.2; // a little livelier than real life
  const p = price * Math.exp((Math.random() - 0.5) * 2 * perTick * 1.7);
  return Math.max(p, asset.base * 0.05);
}

/* --------------------------- indicators --------------------------- */

export function sma(v: number[], n: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < v.length; i++) {
    sum += v[i];
    if (i >= n) sum -= v[i - n];
    out.push(i >= n - 1 ? sum / n : null);
  }
  return out;
}

export function ema(v: number[], n: number): (number | null)[] {
  const k = 2 / (n + 1);
  const out: (number | null)[] = [];
  let prev: number | null = null;
  for (let i = 0; i < v.length; i++) {
    if (i < n - 1) {
      out.push(null);
      continue;
    }
    if (prev === null) {
      prev = v.slice(0, n).reduce((s, x) => s + x, 0) / n;
    } else {
      prev = v[i] * k + prev * (1 - k);
    }
    out.push(prev);
  }
  return out;
}

export function rsi(v: number[], n = 14): (number | null)[] {
  const out: (number | null)[] = [null];
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < v.length; i++) {
    const d = v[i] - v[i - 1];
    const g = Math.max(d, 0);
    const l = Math.max(-d, 0);
    if (i <= n) {
      gain += g / n;
      loss += l / n;
      out.push(i === n ? 100 - 100 / (1 + gain / (loss || 1e-9)) : null);
    } else {
      gain = (gain * (n - 1) + g) / n;
      loss = (loss * (n - 1) + l) / n;
      out.push(100 - 100 / (1 + gain / (loss || 1e-9)));
    }
  }
  return out;
}

export function macd(v: number[]) {
  const e12 = ema(v, 12);
  const e26 = ema(v, 26);
  const line = v.map((_, i) => (e12[i] != null && e26[i] != null ? (e12[i] as number) - (e26[i] as number) : null));
  const valid = line.filter((x): x is number => x != null);
  const sig = ema(valid, 9);
  const offset = line.length - valid.length;
  const signal = line.map((_, i) => (i < offset ? null : sig[i - offset]));
  const hist = line.map((x, i) => (x != null && signal[i] != null ? x - (signal[i] as number) : null));
  return { line, signal, hist };
}

export function bollinger(v: number[], n = 20, k = 2) {
  const mid = sma(v, n);
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];
  for (let i = 0; i < v.length; i++) {
    const m = mid[i];
    if (m == null) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    let s = 0;
    for (let j = i - n + 1; j <= i; j++) s += (v[j] - m) ** 2;
    const sd = Math.sqrt(s / n);
    upper.push(m + k * sd);
    lower.push(m - k * sd);
  }
  return { mid, upper, lower };
}

export function vwap(c: Candle[]) {
  let pv = 0;
  let vv = 0;
  return c.map((x) => {
    pv += ((x.h + x.l + x.c) / 3) * x.v;
    vv += x.v;
    return pv / vv;
  });
}

/* ------------------------------ AI signals ------------------------------ */

export interface Signal {
  score: number; // -100 .. 100
  label: 'Strong Sell' | 'Sell' | 'Neutral' | 'Buy' | 'Strong Buy';
  confidence: number; // 0..1
  reasons: { text: string; weight: number }[];
  rsi: number;
  trend: 'up' | 'down' | 'sideways';
  support: number;
  resistance: number;
  volatility: number; // annualised %
  targetUp: number;
  targetDown: number;
}

/** `perDay` = candles per trading day (1 for daily bars, 3 for the 1M 8-hour bars) so volatility is annualised correctly. */
export function analyze(candles: Candle[], perDay = 1): Signal {
  const closes = candles.map((c) => c.c);
  const last = closes[closes.length - 1];
  const reasons: Signal['reasons'] = [];
  let score = 0;

  const r = (rsi(closes).at(-1) as number | null) ?? 50;
  if (r < 30) {
    score += 25;
    reasons.push({ text: `RSI ${r.toFixed(0)} is oversold - bounce potential`, weight: 25 });
  } else if (r > 70) {
    score -= 25;
    reasons.push({ text: `RSI ${r.toFixed(0)} is overbought - pullback risk`, weight: -25 });
  } else {
    const w = (r - 50) * 0.4;
    score += w;
    reasons.push({ text: `RSI ${r.toFixed(0)} shows ${r > 50 ? 'positive' : 'weak'} momentum`, weight: w });
  }

  const s20 = sma(closes, 20).at(-1) ?? last;
  const s50 = sma(closes, Math.min(50, closes.length - 1)).at(-1) ?? last;
  if (s20 != null && s50 != null) {
    if (s20 > s50) {
      score += 20;
      reasons.push({ text: 'Short-term MA above long-term MA (golden alignment)', weight: 20 });
    } else {
      score -= 20;
      reasons.push({ text: 'Short-term MA below long-term MA (death alignment)', weight: -20 });
    }
    const dist = ((last - s20) / s20) * 100;
    const w = Math.max(-15, Math.min(15, dist * 3));
    score += w;
    reasons.push({ text: `Price is ${Math.abs(dist).toFixed(1)}% ${dist >= 0 ? 'above' : 'below'} its 20-period average`, weight: w });
  }

  const m = macd(closes);
  const h = m.hist.at(-1);
  const hp = m.hist.at(-2);
  if (h != null && hp != null) {
    if (h > 0 && hp <= 0) {
      score += 20;
      reasons.push({ text: 'Fresh MACD bullish crossover', weight: 20 });
    } else if (h < 0 && hp >= 0) {
      score -= 20;
      reasons.push({ text: 'Fresh MACD bearish crossover', weight: -20 });
    } else {
      const w = h > 0 ? 8 : -8;
      score += w;
      reasons.push({ text: `MACD histogram ${h > 0 ? 'positive' : 'negative'} and ${Math.abs(h) > Math.abs(hp) ? 'expanding' : 'contracting'}`, weight: w });
    }
  }

  const bb = bollinger(closes);
  const up = bb.upper.at(-1);
  const lo = bb.lower.at(-1);
  if (up != null && lo != null) {
    if (last > up) {
      score -= 10;
      reasons.push({ text: 'Trading above upper Bollinger band (stretched)', weight: -10 });
    } else if (last < lo) {
      score += 10;
      reasons.push({ text: 'Trading below lower Bollinger band (washed out)', weight: 10 });
    }
  }

  const look = closes.slice(-30);
  const support = Math.min(...candles.slice(-30).map((c) => c.l));
  const resistance = Math.max(...candles.slice(-30).map((c) => c.h));
  const rets = closes.slice(1).map((c, i) => Math.log(c / closes[i]));
  const mean = rets.reduce((s, x) => s + x, 0) / rets.length;
  const sd = Math.sqrt(rets.reduce((s, x) => s + (x - mean) ** 2, 0) / rets.length) * Math.sqrt(perDay); // daily sd
  const slope = (look[look.length - 1] - look[0]) / look[0];
  const trend: Signal['trend'] = slope > 0.02 ? 'up' : slope < -0.02 ? 'down' : 'sideways';

  score = Math.max(-100, Math.min(100, Math.round(score)));
  const label: Signal['label'] =
    score >= 45 ? 'Strong Buy' : score >= 15 ? 'Buy' : score <= -45 ? 'Strong Sell' : score <= -15 ? 'Sell' : 'Neutral';
  const agree = reasons.filter((x) => Math.sign(x.weight) === Math.sign(score || 1)).length / reasons.length;

  return {
    score,
    label,
    confidence: Math.min(0.95, 0.35 + agree * 0.55),
    reasons: reasons.sort((x, y) => Math.abs(y.weight) - Math.abs(x.weight)),
    rsi: r,
    trend,
    support,
    resistance,
    volatility: sd * Math.sqrt(252) * 100,
    targetUp: last * (1 + sd * 6),
    targetDown: last * (1 - sd * 6),
  };
}

/** Synthetic order book around a price. */
export function orderBook(price: number, levels = 12, seed = Date.now()) {
  const r = rng(Math.floor(seed / 1000));
  const tick = price * 0.0004;
  const bids = [];
  const asks = [];
  let cb = 0;
  let ca = 0;
  for (let i = 0; i < levels; i++) {
    const bq = (0.3 + r() * 2.5) * (1 + i * 0.15);
    const aq = (0.3 + r() * 2.5) * (1 + i * 0.15);
    cb += bq;
    ca += aq;
    bids.push({ price: price - tick * (i + 0.5), qty: bq, total: cb });
    asks.push({ price: price + tick * (i + 0.5), qty: aq, total: ca });
  }
  return { bids, asks, spread: tick };
}
