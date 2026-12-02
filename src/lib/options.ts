import { rng } from '@/lib/market';

/* ------------------------------------------------------------------ contracts */

export interface Underlying {
  symbol: string;
  lot: number;
  step: number; // strike interval
  iv: number; // base annualised implied vol
}

export const UNDERLYINGS: Underlying[] = [
  { symbol: 'NIFTY', lot: 75, step: 50, iv: 0.13 },
  { symbol: 'BANKNIFTY', lot: 35, step: 100, iv: 0.16 },
  { symbol: 'SENSEX', lot: 20, step: 100, iv: 0.13 },
];
export const UNDER_MAP = Object.fromEntries(UNDERLYINGS.map((u) => [u.symbol, u]));

export type OptType = 'CE' | 'PE';

export interface Contract {
  under: string;
  expiry: number; // epoch ms (15:30 IST on expiry day, approximated in local time)
  strike: number;
  type: OptType;
}

export const contractId = (c: Contract) => `${c.under}|${c.expiry}|${c.strike}|${c.type}`;
export const parseContract = (id: string): Contract => {
  const [under, e, k, t] = id.split('|');
  return { under, expiry: Number(e), strike: Number(k), type: t as OptType };
};
export const contractLabel = (c: Contract) => `${c.under} ${fmtExpiry(c.expiry)} ${c.strike} ${c.type}`;
export const fmtExpiry = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }).toUpperCase();

/** Next 3 weekly expiries (Thursdays) + the following monthly (last Thursday). */
export function expiries(now: number): number[] {
  const out: number[] = [];
  const d = new Date(now);
  d.setHours(15, 30, 0, 0);
  while (out.length < 3) {
    if (d.getDay() === 4 && d.getTime() > now) out.push(d.getTime());
    d.setDate(d.getDate() + 1);
  }
  const m = new Date(out[2]);
  m.setMonth(m.getMonth() + 1, 1);
  m.setHours(15, 30, 0, 0);
  const lastDay = new Date(m.getFullYear(), m.getMonth() + 1, 0);
  lastDay.setHours(15, 30, 0, 0);
  while (lastDay.getDay() !== 4) lastDay.setDate(lastDay.getDate() - 1);
  out.push(lastDay.getTime());
  return out;
}

/* ------------------------------------------------------------------ Black-Scholes */

const R_FREE = 0.065; // ~ Indian risk-free rate
const YEAR = 365 * 86400e3;

function ncdf(x: number) {
  // Abramowitz-Stegun approximation
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}
const npdf = (x: number) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);

export interface Greeks {
  price: number;
  delta: number;
  gamma: number;
  theta: number; // per day
  vega: number; // per 1 vol point
  iv: number;
}

export function bs(S: number, K: number, T: number, iv: number, type: OptType): Greeks {
  if (T <= 0) {
    const intrinsic = Math.max(0, type === 'CE' ? S - K : K - S);
    return { price: intrinsic, delta: intrinsic > 0 ? (type === 'CE' ? 1 : -1) : 0, gamma: 0, theta: 0, vega: 0, iv };
  }
  const sq = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (R_FREE + (iv * iv) / 2) * T) / (iv * sq);
  const d2 = d1 - iv * sq;
  const disc = Math.exp(-R_FREE * T);
  const price = type === 'CE' ? S * ncdf(d1) - K * disc * ncdf(d2) : K * disc * ncdf(-d2) - S * ncdf(-d1);
  const delta = type === 'CE' ? ncdf(d1) : ncdf(d1) - 1;
  const gamma = npdf(d1) / (S * iv * sq);
  const thetaY = type === 'CE' ? (-S * npdf(d1) * iv) / (2 * sq) - R_FREE * K * disc * ncdf(d2) : (-S * npdf(d1) * iv) / (2 * sq) + R_FREE * K * disc * ncdf(-d2);
  return { price: Math.max(0.05, price), delta, gamma, theta: thetaY / 365, vega: (S * npdf(d1) * sq) / 100, iv };
}

/** Volatility smile: OTM strikes carry higher IV, puts a little more (skew). */
export function smileIv(u: Underlying, spot: number, K: number, type: OptType) {
  const m = Math.log(K / spot);
  return u.iv * (1 + 22 * m * m) + (type === 'PE' && K < spot ? Math.abs(m) * 0.35 : 0) + (type === 'CE' && K > spot ? Math.abs(m) * 0.08 : 0);
}

export function priceContract(c: Contract, spot: number, now: number): Greeks {
  const u = UNDER_MAP[c.under];
  const T = Math.max(0, (c.expiry - now) / YEAR);
  const iv = smileIv(u, spot, c.strike, c.type);
  const g = bs(spot, c.strike, T, iv, c.type);
  return { ...g, price: Math.round(g.price * 20) / 20 };
}

/* ------------------------------------------------------------------ option chain */

export interface ChainSide extends Greeks {
  ltp: number;
  chg: number;
  oi: number;
  chgOi: number;
  volume: number;
}
export interface ChainRow {
  strike: number;
  ce: ChainSide;
  pe: ChainSide;
}

export function chain(under: string, spot: number, expiry: number, now: number, open: number, width = 12): { rows: ChainRow[]; atm: number; pcr: number; maxPain: number } {
  const u = UNDER_MAP[under];
  const atm = Math.round(spot / u.step) * u.step;
  const r = rng(Math.floor(expiry / 86400e3) * 7 + under.length * 131);
  const rows: ChainRow[] = [];
  for (let i = -width; i <= width; i++) {
    const K = atm + i * u.step;
    const side = (type: OptType): ChainSide => {
      const c = { under, expiry, strike: K, type };
      const g = priceContract(c, spot, now);
      const prev = priceContract(c, open, now - 86400e3 * 0.3);
      const dist = Math.abs(i);
      const bias = type === 'PE' ? (i < 0 ? 1.25 : 0.7) : i > 0 ? 1.25 : 0.7;
      const oi = Math.round((Math.exp(-dist / 5) * 90 + 6 + r() * 25) * bias * (dist % 2 === 0 ? 1.2 : 1) * 1e5) / 1e5;
      return { ...g, ltp: g.price, chg: g.price - prev.price, oi: oi * u.lot * 1000, chgOi: (r() - 0.4) * oi * u.lot * 220, volume: Math.round(oi * u.lot * 4000 * (0.5 + r())) };
    };
    rows.push({ strike: K, ce: side('CE'), pe: side('PE') });
  }
  const ceOi = rows.reduce((s, x) => s + x.ce.oi, 0);
  const peOi = rows.reduce((s, x) => s + x.pe.oi, 0);
  // max pain: strike where option writers pay the least at expiry
  let maxPain = atm;
  let best = Infinity;
  for (const row of rows) {
    const pain = rows.reduce((s, x) => s + x.ce.oi * Math.max(0, row.strike - x.strike) + x.pe.oi * Math.max(0, x.strike - row.strike), 0);
    if (pain < best) {
      best = pain;
      maxPain = row.strike;
    }
  }
  return { rows, atm, pcr: peOi / ceOi, maxPain };
}

/* ------------------------------------------------------------------ strategies & payoff */

export interface Leg {
  id: string;
  contract: Contract;
  side: 'buy' | 'sell';
  lots: number;
  premium: number;
}

export function payoffAt(legs: Leg[], S: number) {
  return legs.reduce((sum, l) => {
    const u = UNDER_MAP[l.contract.under];
    const intrinsic = Math.max(0, l.contract.type === 'CE' ? S - l.contract.strike : l.contract.strike - S);
    const per = (intrinsic - l.premium) * (l.side === 'buy' ? 1 : -1);
    return sum + per * l.lots * u.lot;
  }, 0);
}

/** Mark-to-market value before expiry (T+0 line). */
export function payoffNow(legs: Leg[], S: number, now: number) {
  return legs.reduce((sum, l) => {
    const u = UNDER_MAP[l.contract.under];
    const v = priceContract(l.contract, S, now).price;
    return sum + (v - l.premium) * (l.side === 'buy' ? 1 : -1) * l.lots * u.lot;
  }, 0);
}

export function strategyStats(legs: Leg[], spot: number) {
  if (!legs.length) return { maxProfit: 0, maxLoss: 0, breakevens: [] as number[], net: 0, unlimitedUp: false, unlimitedDown: false };
  const lo = spot * 0.85;
  const hi = spot * 1.15;
  const N = 400;
  let maxP = -Infinity;
  let maxL = Infinity;
  const be: number[] = [];
  let prev = payoffAt(legs, lo);
  for (let i = 0; i <= N; i++) {
    const S = lo + ((hi - lo) * i) / N;
    const p = payoffAt(legs, S);
    maxP = Math.max(maxP, p);
    maxL = Math.min(maxL, p);
    if (i > 0 && Math.sign(p) !== Math.sign(prev) && prev !== 0) be.push(Math.round(S));
    prev = p;
  }
  const slopeUp = payoffAt(legs, hi * 1.5) - payoffAt(legs, hi);
  const slopeDown = payoffAt(legs, lo * 0.5) - payoffAt(legs, lo);
  const net = legs.reduce((s, l) => s + l.premium * l.lots * UNDER_MAP[l.contract.under].lot * (l.side === 'buy' ? -1 : 1), 0);
  return { maxProfit: maxP, maxLoss: maxL, breakevens: be, net, unlimitedUp: slopeUp > 1, unlimitedDown: slopeDown > 1 || slopeUp < -1 || slopeDown < -1 };
}

/** Approximate SPAN-like margin for short options: 12% of notional less OTM amount, min 4%. */
export function shortMargin(c: Contract, spot: number, lots: number) {
  const u = UNDER_MAP[c.under];
  const otm = Math.max(0, c.type === 'CE' ? c.strike - spot : spot - c.strike);
  return Math.max(spot * 0.04, spot * 0.12 - otm * 0.5) * u.lot * lots;
}

export type StrategyKey = 'long_call' | 'long_put' | 'bull_call' | 'bear_put' | 'straddle' | 'strangle' | 'short_straddle' | 'iron_condor';

export const STRATEGIES: { key: StrategyKey; name: string; view: 'Bullish' | 'Bearish' | 'Neutral' | 'Volatile' }[] = [
  { key: 'long_call', name: 'Buy Call', view: 'Bullish' },
  { key: 'bull_call', name: 'Bull Call Spread', view: 'Bullish' },
  { key: 'long_put', name: 'Buy Put', view: 'Bearish' },
  { key: 'bear_put', name: 'Bear Put Spread', view: 'Bearish' },
  { key: 'straddle', name: 'Long Straddle', view: 'Volatile' },
  { key: 'strangle', name: 'Long Strangle', view: 'Volatile' },
  { key: 'short_straddle', name: 'Short Straddle', view: 'Neutral' },
  { key: 'iron_condor', name: 'Iron Condor', view: 'Neutral' },
];

export function buildStrategy(key: StrategyKey, under: string, expiry: number, spot: number, now: number): Leg[] {
  const u = UNDER_MAP[under];
  const atm = Math.round(spot / u.step) * u.step;
  const s = u.step;
  const leg = (strike: number, type: OptType, side: 'buy' | 'sell'): Leg => {
    const contract = { under, expiry, strike, type };
    return { id: `${contractId(contract)}|${side}`, contract, side, lots: 1, premium: priceContract(contract, spot, now).price };
  };
  switch (key) {
    case 'long_call':
      return [leg(atm, 'CE', 'buy')];
    case 'long_put':
      return [leg(atm, 'PE', 'buy')];
    case 'bull_call':
      return [leg(atm, 'CE', 'buy'), leg(atm + 4 * s, 'CE', 'sell')];
    case 'bear_put':
      return [leg(atm, 'PE', 'buy'), leg(atm - 4 * s, 'PE', 'sell')];
    case 'straddle':
      return [leg(atm, 'CE', 'buy'), leg(atm, 'PE', 'buy')];
    case 'strangle':
      return [leg(atm + 4 * s, 'CE', 'buy'), leg(atm - 4 * s, 'PE', 'buy')];
    case 'short_straddle':
      return [leg(atm, 'CE', 'sell'), leg(atm, 'PE', 'sell')];
    case 'iron_condor':
      return [leg(atm + 4 * s, 'CE', 'sell'), leg(atm + 8 * s, 'CE', 'buy'), leg(atm - 4 * s, 'PE', 'sell'), leg(atm - 8 * s, 'PE', 'buy')];
  }
}
