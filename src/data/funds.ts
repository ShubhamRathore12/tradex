import { rng } from '@/lib/market';

/** Fictional mutual funds (illustrative only). Returns are annualised CAGR. */
export interface Fund {
  id: string;
  name: string;
  amc: string;
  category: 'Large Cap' | 'Flexi Cap' | 'Mid Cap' | 'Small Cap' | 'Index' | 'ELSS' | 'Debt' | 'Liquid' | 'Hybrid' | 'International';
  risk: 'Low' | 'Moderate' | 'Moderately High' | 'High' | 'Very High';
  r1: number;
  r3: number;
  r5: number;
  expense: number;
  aum: number; // crore
  rating: number;
  minSip: number;
  minLump: number;
  exitLoad: string;
  lockIn?: string;
  nav0: number;
  vol: number;
  color: string;
  manager: string;
  top: string[];
}

const f = (x: Fund) => x;

export const FUNDS: Fund[] = [
  f({ id: 'f1', name: 'Horizon Bluechip Fund', amc: 'Horizon AMC', category: 'Large Cap', risk: 'Very High', r1: 14.2, r3: 15.8, r5: 17.1, expense: 0.62, aum: 41250, rating: 5, minSip: 100, minLump: 500, exitLoad: '1% if redeemed within 1 year', nav0: 92.4, vol: 0.12, color: '#7C5CFF', manager: 'A. Mehra', top: ['HDB', 'RELIANCE', 'INFY', 'MSFT', 'AAPL'] }),
  f({ id: 'f2', name: 'Summit Flexi Cap Fund', amc: 'Summit Mutual Fund', category: 'Flexi Cap', risk: 'Very High', r1: 18.9, r3: 19.4, r5: 21.2, expense: 0.71, aum: 58600, rating: 5, minSip: 500, minLump: 1000, exitLoad: '1% within 365 days', nav0: 78.1, vol: 0.14, color: '#00D4FF', manager: 'R. Iyer', top: ['NVDA', 'HDB', 'GOOGL', 'INFY', 'AMZN'] }),
  f({ id: 'f3', name: 'Velocity Midcap Opportunities', amc: 'Velocity AMC', category: 'Mid Cap', risk: 'Very High', r1: 24.6, r3: 26.1, r5: 27.9, expense: 0.58, aum: 29800, rating: 4, minSip: 100, minLump: 500, exitLoad: '1% within 1 year', nav0: 156.3, vol: 0.18, color: '#FF8A3D', manager: 'S. Kapoor', top: ['AMD', 'NFLX', 'TSLA', 'V', 'DIS'] }),
  f({ id: 'f4', name: 'Sprout Small Cap Fund', amc: 'Sprout Investments', category: 'Small Cap', risk: 'Very High', r1: 29.3, r3: 31.8, r5: 33.4, expense: 0.66, aum: 21400, rating: 4, minSip: 100, minLump: 1000, exitLoad: '1% within 1 year', nav0: 211.7, vol: 0.22, color: '#16E08A', manager: 'P. Nair', top: ['ARKK', 'SOL', 'ADA', 'AMD', 'TSLA'] }),
  f({ id: 'f5', name: 'Anchor Nifty 50 Index Fund', amc: 'Anchor AMC', category: 'Index', risk: 'Very High', r1: 12.1, r3: 13.6, r5: 15.2, expense: 0.18, aum: 18900, rating: 4, minSip: 100, minLump: 100, exitLoad: 'Nil', nav0: 168.9, vol: 0.11, color: '#FFC94D', manager: 'Passive desk', top: ['NIFTY'] }),
  f({ id: 'f6', name: 'Shield Tax Saver (ELSS)', amc: 'Shield Mutual Fund', category: 'ELSS', risk: 'Very High', r1: 16.4, r3: 18.2, r5: 19.6, expense: 0.74, aum: 15200, rating: 5, minSip: 500, minLump: 500, exitLoad: 'Nil', lockIn: '3 years (Section 80C)', nav0: 64.2, vol: 0.13, color: '#FF5C8A', manager: 'K. Rao', top: ['HDB', 'INFY', 'RELIANCE', 'JPM', 'V'] }),
  f({ id: 'f7', name: 'Steady Corporate Bond Fund', amc: 'Steady AMC', category: 'Debt', risk: 'Moderate', r1: 7.9, r3: 6.8, r5: 7.1, expense: 0.33, aum: 24600, rating: 4, minSip: 500, minLump: 1000, exitLoad: 'Nil', nav0: 31.6, vol: 0.015, color: '#9AA3B8', manager: 'M. Das', top: ['AAA PSU bonds', 'Corporate bonds', 'G-Secs'] }),
  f({ id: 'f8', name: 'Reserve Liquid Fund', amc: 'Reserve Mutual Fund', category: 'Liquid', risk: 'Low', r1: 7.2, r3: 6.4, r5: 5.6, expense: 0.2, aum: 46100, rating: 4, minSip: 500, minLump: 500, exitLoad: 'Graded, nil after 7 days', nav0: 3842.5, vol: 0.003, color: '#4FC3F7', manager: 'Treasury desk', top: ['T-Bills', 'CPs', 'CDs'] }),
  f({ id: 'f9', name: 'Balance Advantage Hybrid', amc: 'Balance AMC', category: 'Hybrid', risk: 'Moderately High', r1: 11.4, r3: 12.2, r5: 13.0, expense: 0.69, aum: 33700, rating: 4, minSip: 100, minLump: 500, exitLoad: '1% within 1 year', nav0: 48.7, vol: 0.07, color: '#A78BFA', manager: 'V. Shah', top: ['Equity 55%', 'Debt 35%', 'Gold 10%'] }),
  f({ id: 'f10', name: 'Globe US Tech FoF', amc: 'Globe AMC', category: 'International', risk: 'Very High', r1: 27.5, r3: 16.9, r5: 20.4, expense: 0.52, aum: 7400, rating: 3, minSip: 500, minLump: 1000, exitLoad: '1% within 1 year', nav0: 41.9, vol: 0.2, color: '#0866FF', manager: 'Global desk', top: ['NVDA', 'MSFT', 'AAPL', 'GOOGL', 'META'] }),
];

export const FUND_MAP = Object.fromEntries(FUNDS.map((x) => [x.id, x]));

const DAY = 86400e3;

/**
 * Deterministic NAV path: drift matches the fund's 3Y CAGR, plus seeded daily noise and a small
 * intraday wiggle so live holdings visibly update. Same inputs always give the same NAV.
 */
export function navAt(fund: Fund, t: number) {
  const day = Math.floor(t / DAY);
  const r = rng(day * 31 + Number(fund.id.slice(1)) * 977);
  const years = (t - Date.UTC(2026, 0, 1)) / (365 * DAY);
  const drift = Math.log(1 + fund.r3 / 100) * years;
  const noise = (r() - 0.5) * fund.vol * 0.06 + Math.sin(day / 9 + Number(fund.id.slice(1))) * fund.vol * 0.05;
  const intraday = Math.sin(t / 60e3 + Number(fund.id.slice(1))) * fund.vol * 0.002;
  return fund.nav0 * Math.exp(drift + noise + intraday);
}

export function navSeries(fund: Fund, now: number, days: number, points = 90) {
  const out: number[] = [];
  for (let i = points; i >= 0; i--) out.push(navAt(fund, now - (days * DAY * i) / points));
  return out;
}

/** Future value of a monthly SIP at an annual return. */
export function sipFutureValue(monthly: number, annualPct: number, years: number) {
  const i = annualPct / 100 / 12;
  const n = years * 12;
  return i === 0 ? monthly * n : monthly * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
}
