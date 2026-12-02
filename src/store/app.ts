import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { ASSET_MAP } from '@/data/assets';
import { FUND_MAP, navAt } from '@/data/funds';
import { IPO_MAP } from '@/data/ipo';
import { contractLabel, parseContract, priceContract, shortMargin, UNDER_MAP, type Contract } from '@/lib/options';
import { vault } from '@/lib/secure';
import { usePrices } from '@/store/prices';
import { fmt } from '@/theme';

export type Side = 'buy' | 'sell';
export type OrderType = 'market' | 'limit' | 'stop';
export type OrderStatus = 'open' | 'filled' | 'cancelled' | 'rejected';

export interface Order {
  id: string;
  symbol: string;
  side: Side;
  type: OrderType;
  qty: number;
  limitPrice?: number;
  stopPrice?: number;
  sl?: number;
  tp?: number;
  status: OrderStatus;
  createdAt: number;
  filledAt?: number;
  fillPrice?: number;
  note?: string;
}

export interface Holding {
  qty: number;
  avg: number;
  sl?: number;
  tp?: number;
  openedAt: number;
}

export interface Txn {
  id: string;
  kind: 'deposit' | 'withdraw' | 'buy' | 'sell' | 'fee' | 'sip' | 'fno' | 'mf' | 'ipo' | 'refund' | 'gtt';
  symbol?: string;
  qty?: number;
  price?: number;
  amount: number; // signed cash impact
  pnl?: number;
  held?: number; // ms the position was held (sells), for tax P&L
  t: number;
}

export interface Alert {
  id: string;
  symbol: string;
  cond: 'above' | 'below';
  price: number;
  active: boolean;
  createdAt: number;
  triggeredAt?: number;
}

export interface Sip {
  id: string;
  symbol: string;
  amount: number;
  every: 'minute' | 'daily' | 'weekly' | 'monthly';
  nextRun: number;
  active: boolean;
  runs: number;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  t: number;
  read: boolean;
  kind: 'order' | 'alert' | 'sip' | 'system';
}

export interface FnoPos {
  id: string; // contract id
  qty: number; // signed units: + long, - short
  avg: number; // INR premium
  openedAt: number;
}

export interface MfHolding {
  units: number;
  investedInr: number;
  firstAt: number;
}

export interface MfSip {
  id: string;
  fundId: string;
  amountInr: number;
  every: 'minute' | 'monthly';
  nextRun: number;
  active: boolean;
  runs: number;
}

export type IpoStatus = 'mandate' | 'applied' | 'allotted' | 'not_allotted' | 'listed' | 'cancelled';
export interface IpoApp {
  id: string;
  ipoId: string;
  lots: number;
  price: number; // INR bid
  amountInr: number;
  amountUsd: number; // blocked
  upi: string;
  status: IpoStatus;
  t: number;
  nextAt: number;
  listPrice?: number;
  pnlUsd?: number;
}

export interface Gtt {
  id: string;
  symbol: string;
  kind: 'single' | 'oco';
  side: Side;
  qty: number;
  trigger: number; // single
  dir: 'above' | 'below';
  target?: number; // oco
  stop?: number; // oco
  status: 'active' | 'triggered' | 'cancelled' | 'failed';
  createdAt: number;
  triggeredAt?: number;
  note?: string;
}

/** Flat ₹20 per executed F&O / IPO-less order (discount-broker style). */
export const FNO_FEE_INR = 20;

export interface Settings {
  haptics: boolean;
  hideBalances: boolean;
  apiKey: string;
  confirmOrders: boolean;
  aiEffort: 'low' | 'medium' | 'high';
  name: string;
}

export interface PlaceArgs {
  symbol: string;
  side: Side;
  type: OrderType;
  qty: number;
  limitPrice?: number;
  stopPrice?: number;
  sl?: number;
  tp?: number;
}

export interface EngineEvent {
  kind: 'fill' | 'alert' | 'sl' | 'tp' | 'sip' | 'reject';
  title: string;
  body: string;
}

export const API_KEY_VAULT = 'tradex.claude.key';
export const FEE_RATE = 0.0005; // 0.05%
export const STARTING_CASH = 100_000;

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const EVERY_MS: Record<Sip['every'], number> = {
  minute: 60e3,
  daily: 86400e3,
  weekly: 7 * 86400e3,
  monthly: 30 * 86400e3,
};

interface AppState {
  cash: number;
  holdings: Record<string, Holding>;
  orders: Order[];
  txns: Txn[];
  watchlist: string[];
  alerts: Alert[];
  sips: Sip[];
  notifications: Notification[];
  equity: { t: number; v: number }[];
  realized: number;
  settings: Settings;
  onboarded: boolean;
  fno: FnoPos[];
  mf: Record<string, MfHolding>;
  mfSips: MfSip[];
  ipoApps: IpoApp[];
  gtts: Gtt[];

  placeOrder: (a: PlaceArgs, price: number) => { ok: boolean; msg: string; order?: Order };
  cancelOrder: (id: string) => void;
  setProtection: (symbol: string, sl?: number, tp?: number) => void;
  closePosition: (symbol: string, price: number) => { ok: boolean; msg: string };
  toggleWatch: (symbol: string) => void;
  reorderWatch: (list: string[]) => void;
  addAlert: (symbol: string, cond: Alert['cond'], price: number) => void;
  removeAlert: (id: string) => void;
  toggleAlert: (id: string) => void;
  addSip: (symbol: string, amount: number, every: Sip['every']) => void;
  toggleSip: (id: string) => void;
  removeSip: (id: string) => void;
  deposit: (amt: number) => void;
  withdraw: (amt: number) => boolean;
  markRead: () => void;
  updateSettings: (s: Partial<Settings>) => void;
  setOnboarded: () => void;
  resetAccount: () => void;
  processTick: (prices: Record<string, number>) => EngineEvent[];

  tradeOption: (contract: Contract, side: Side, lots: number, priceInr: number, prices: Record<string, number>) => { ok: boolean; msg: string };
  exitOption: (id: string, prices: Record<string, number>) => { ok: boolean; msg: string };
  mfInvest: (fundId: string, amountInr: number, usdinr: number) => { ok: boolean; msg: string };
  mfRedeem: (fundId: string, fraction: number, usdinr: number) => { ok: boolean; msg: string };
  addMfSip: (fundId: string, amountInr: number, every: MfSip['every']) => void;
  toggleMfSip: (id: string) => void;
  removeMfSip: (id: string) => void;
  applyIpo: (ipoId: string, lots: number, price: number, upi: string, usdinr: number) => { ok: boolean; msg: string; id?: string };
  approveMandate: (id: string) => void;
  cancelIpo: (id: string) => void;
  addGtt: (g: Omit<Gtt, 'id' | 'status' | 'createdAt'>) => { ok: boolean; msg: string };
  cancelGtt: (id: string) => void;
}

const seedHoldings = (): Record<string, Holding> => {
  const t = Date.now() - 40 * 86400e3;
  return {
    AAPL: { qty: 25, avg: 201.4, openedAt: t },
    NVDA: { qty: 60, avg: 112.8, openedAt: t },
    BTC: { qty: 0.18, avg: 81200, openedAt: t },
    ETH: { qty: 2.5, avg: 3310, openedAt: t },
    SPY: { qty: 12, avg: 571.2, openedAt: t },
    XAU: { qty: 3, avg: 2480, openedAt: t },
  };
};

const initial = () => {
  const holdings = seedHoldings();
  const invested = Object.values(holdings).reduce((s, h) => s + h.qty * h.avg, 0);
  const cash = STARTING_CASH - invested * 0.6; // seed: some unrealised gains baked in
  return {
    cash: Math.round(cash * 100) / 100,
    holdings,
    orders: [] as Order[],
    txns: [{ id: uid(), kind: 'deposit' as const, amount: STARTING_CASH, t: Date.now() - 41 * 86400e3 }],
    watchlist: ['BTC', 'NVDA', 'TSLA', 'AAPL', 'ETH', 'SOL', 'NIFTY', 'XAU'],
    alerts: [] as Alert[],
    sips: [] as Sip[],
    notifications: [
      { id: uid(), title: 'Welcome to TradeX', body: 'You have a $100,000 paper account. Every trade is simulated - practice risk-free.', t: Date.now(), read: false, kind: 'system' as const },
    ],
    equity: [] as { t: number; v: number }[],
    realized: 0,
    fno: [] as FnoPos[],
    mf: {} as Record<string, MfHolding>,
    mfSips: [] as MfSip[],
    ipoApps: [] as IpoApp[],
    gtts: [] as Gtt[],
  };
};

/** Margin currently blocked by short option positions, in USD. */
export function fnoMarginUsd(fno: FnoPos[], prices: Record<string, number>) {
  const fx = prices.USDINR || 84;
  return fno.reduce((s, p) => {
    if (p.qty >= 0) return s;
    const c = parseContract(p.id);
    return s + shortMargin(c, prices[c.under] ?? 0, Math.abs(p.qty) / UNDER_MAP[c.under].lot) / fx;
  }, 0);
}

/** Value of non-stock products in USD: F&O mark-to-market, mutual funds, IPO money blocked. */
export function productsValue(st: Pick<AppState, 'fno' | 'mf' | 'ipoApps'>, prices: Record<string, number>, now: number) {
  const fx = prices.USDINR || 84;
  let fnoMtm = 0;
  let fnoPnl = 0;
  for (const p of st.fno) {
    const c = parseContract(p.id);
    const ltp = priceContract(c, prices[c.under] ?? 0, now).price;
    fnoMtm += (p.qty * ltp) / fx; // long = asset, short = liability
    fnoPnl += ((ltp - p.avg) * p.qty) / fx;
  }
  let mfValue = 0;
  let mfInvested = 0;
  for (const [id, h] of Object.entries(st.mf)) {
    const f = FUND_MAP[id];
    if (!f) continue;
    mfValue += (h.units * navAt(f, now)) / fx;
    mfInvested += h.investedInr / fx;
  }
  const ipoBlocked = st.ipoApps.filter((a) => a.status === 'mandate' || a.status === 'applied' || a.status === 'allotted').reduce((s, a) => s + a.amountUsd, 0);
  return { fnoMtm, fnoPnl, mfValue, mfInvested, ipoBlocked, total: fnoMtm + mfValue + ipoBlocked };
}

/** Core fill logic shared by market orders, triggered orders, SL/TP and SIPs. */
function fill(
  s: Pick<AppState, 'cash' | 'holdings' | 'txns' | 'realized'>,
  symbol: string,
  side: Side,
  qty: number,
  price: number,
  kind: Txn['kind'] = side,
): { ok: boolean; msg: string; patch?: Partial<AppState> } {
  const notional = qty * price;
  const fee = notional * FEE_RATE;
  const holdings = { ...s.holdings };
  const h = holdings[symbol];
  if (side === 'buy') {
    if (notional + fee > s.cash + 1e-6) return { ok: false, msg: `Insufficient funds: need ${fmt.usd(notional + fee)}, have ${fmt.usd(s.cash)}` };
    const newQty = (h?.qty ?? 0) + qty;
    const avg = ((h?.qty ?? 0) * (h?.avg ?? 0) + notional) / newQty;
    holdings[symbol] = { qty: newQty, avg, sl: h?.sl, tp: h?.tp, openedAt: h?.openedAt ?? Date.now() };
    return {
      ok: true,
      msg: `Bought ${fmt.qty(qty)} ${symbol} @ ${fmt.price(price)}`,
      patch: {
        cash: s.cash - notional - fee,
        holdings,
        txns: [{ id: uid(), kind, symbol, qty, price, amount: -(notional + fee), t: Date.now() }, ...s.txns].slice(0, 300),
      },
    };
  }
  if (!h || h.qty < qty - 1e-9) return { ok: false, msg: `You only hold ${fmt.qty(h?.qty ?? 0)} ${symbol}` };
  const pnl = (price - h.avg) * qty - fee;
  const left = h.qty - qty;
  if (left <= 1e-9) delete holdings[symbol];
  else holdings[symbol] = { ...h, qty: left };
  return {
    ok: true,
    msg: `Sold ${fmt.qty(qty)} ${symbol} @ ${fmt.price(price)} (${fmt.signedUsd(pnl)})`,
    patch: {
      cash: s.cash + notional - fee,
      holdings,
      realized: s.realized + pnl,
      txns: [{ id: uid(), kind, symbol, qty, price, amount: notional - fee, pnl, held: Date.now() - h.openedAt, t: Date.now() }, ...s.txns].slice(0, 300),
    },
  };
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...initial(),
      settings: { haptics: true, hideBalances: false, apiKey: '', confirmOrders: true, aiEffort: 'low', name: 'Trader' },
      onboarded: false,

      placeOrder: (a, price) => {
        if (!ASSET_MAP[a.symbol]) return { ok: false, msg: 'Unknown symbol' };
        if (!(a.qty > 0)) return { ok: false, msg: 'Enter a quantity greater than 0' };
        const base: Order = {
          id: uid(),
          symbol: a.symbol,
          side: a.side,
          type: a.type,
          qty: a.qty,
          limitPrice: a.limitPrice,
          stopPrice: a.stopPrice,
          sl: a.sl,
          tp: a.tp,
          status: 'open',
          createdAt: Date.now(),
        };
        if (a.type === 'limit' && !(a.limitPrice && a.limitPrice > 0)) return { ok: false, msg: 'Set a limit price' };
        if (a.type === 'stop' && !(a.stopPrice && a.stopPrice > 0)) return { ok: false, msg: 'Set a stop price' };
        if (a.side === 'sell') {
          const held = get().holdings[a.symbol]?.qty ?? 0;
          if (held < a.qty - 1e-9) return { ok: false, msg: `You only hold ${fmt.qty(held)} ${a.symbol}` };
        }
        if (a.type === 'market') {
          const r = fill(get(), a.symbol, a.side, a.qty, price);
          if (!r.ok) return { ok: false, msg: r.msg };
          const order = { ...base, status: 'filled' as const, filledAt: Date.now(), fillPrice: price };
          set({ ...r.patch, orders: [order, ...get().orders].slice(0, 200) });
          if (a.side === 'buy' && (a.sl || a.tp)) get().setProtection(a.symbol, a.sl, a.tp);
          return { ok: true, msg: r.msg, order };
        }
        if (a.side === 'buy') {
          const px = a.limitPrice ?? a.stopPrice ?? price;
          const reserved = get()
            .orders.filter((o) => o.status === 'open' && o.side === 'buy')
            .reduce((s, o) => s + o.qty * (o.limitPrice ?? o.stopPrice ?? 0), 0);
          if (a.qty * px * (1 + FEE_RATE) + reserved > get().cash) return { ok: false, msg: 'Insufficient buying power for this pending order' };
        }
        set({ orders: [base, ...get().orders].slice(0, 200) });
        return { ok: true, msg: `${a.type.toUpperCase()} ${a.side} ${fmt.qty(a.qty)} ${a.symbol} @ ${fmt.price((a.limitPrice ?? a.stopPrice) as number)} placed`, order: base };
      },

      cancelOrder: (id) => set({ orders: get().orders.map((o) => (o.id === id && o.status === 'open' ? { ...o, status: 'cancelled' } : o)) }),

      setProtection: (symbol, sl, tp) => {
        const h = get().holdings[symbol];
        if (!h) return;
        set({ holdings: { ...get().holdings, [symbol]: { ...h, sl, tp } } });
      },

      closePosition: (symbol, price) => {
        const h = get().holdings[symbol];
        if (!h) return { ok: false, msg: 'No position' };
        return get().placeOrder({ symbol, side: 'sell', type: 'market', qty: h.qty }, price);
      },

      toggleWatch: (symbol) => {
        const w = get().watchlist;
        set({ watchlist: w.includes(symbol) ? w.filter((x) => x !== symbol) : [...w, symbol] });
      },
      reorderWatch: (list) => set({ watchlist: list }),

      addAlert: (symbol, cond, price) =>
        set({ alerts: [{ id: uid(), symbol, cond, price, active: true, createdAt: Date.now() }, ...get().alerts] }),
      removeAlert: (id) => set({ alerts: get().alerts.filter((a) => a.id !== id) }),
      toggleAlert: (id) => set({ alerts: get().alerts.map((a) => (a.id === id ? { ...a, active: !a.active, triggeredAt: undefined } : a)) }),

      addSip: (symbol, amount, every) =>
        set({ sips: [{ id: uid(), symbol, amount, every, nextRun: Date.now() + 5000, active: true, runs: 0 }, ...get().sips] }),
      toggleSip: (id) => set({ sips: get().sips.map((x) => (x.id === id ? { ...x, active: !x.active } : x)) }),
      removeSip: (id) => set({ sips: get().sips.filter((x) => x.id !== id) }),

      deposit: (amt) => set({ cash: get().cash + amt, txns: [{ id: uid(), kind: 'deposit', amount: amt, t: Date.now() }, ...get().txns] }),
      withdraw: (amt) => {
        if (amt > get().cash) return false;
        set({ cash: get().cash - amt, txns: [{ id: uid(), kind: 'withdraw', amount: -amt, t: Date.now() }, ...get().txns] });
        return true;
      },

      markRead: () => set({ notifications: get().notifications.map((n) => ({ ...n, read: true })) }),
      updateSettings: (s) => set({ settings: { ...get().settings, ...s } }),
      setOnboarded: () => set({ onboarded: true }),
      resetAccount: () => set({ ...initial() }),

      tradeOption: (contract, side, lots, priceInr, prices) => {
        if (!(lots > 0) || !Number.isInteger(lots)) return { ok: false, msg: 'Enter whole lots' };
        if (contract.expiry <= Date.now()) return { ok: false, msg: 'Contract has expired' };
        const st = get();
        const fx = prices.USDINR || 84;
        const u = UNDER_MAP[contract.under];
        const id = `${contract.under}|${contract.expiry}|${contract.strike}|${contract.type}`;
        const d = (side === 'buy' ? 1 : -1) * lots * u.lot;
        const cur = st.fno.find((p) => p.id === id);
        const q0 = cur?.qty ?? 0;
        const q1 = q0 + d;
        // realised P&L on the part that reduces the existing position
        const closing = Math.sign(q0) !== Math.sign(d) && q0 !== 0 ? Math.min(Math.abs(q0), Math.abs(d)) : 0;
        const realisedInr = closing ? (priceInr - (cur as FnoPos).avg) * closing * Math.sign(q0) : 0;
        const cashFlowInr = -d * priceInr - FNO_FEE_INR;
        let avg = cur?.avg ?? priceInr;
        if (q1 === 0) avg = 0;
        else if (Math.sign(q1) !== Math.sign(q0)) avg = priceInr; // flipped side
        else if (Math.abs(q1) > Math.abs(q0)) avg = (Math.abs(q0) * (cur?.avg ?? 0) + Math.abs(d) * priceInr) / Math.abs(q1);
        const fno = q1 === 0 ? st.fno.filter((p) => p.id !== id) : cur ? st.fno.map((p) => (p.id === id ? { ...p, qty: q1, avg } : p)) : [...st.fno, { id, qty: q1, avg, openedAt: Date.now() }];
        const cash = st.cash + cashFlowInr / fx;
        const margin = fnoMarginUsd(fno, prices);
        if (cash - margin < -1e-6) {
          return { ok: false, msg: `Insufficient margin: required ${fmt.usd(margin + Math.max(0, -cashFlowInr / fx))}, available ${fmt.usd(st.cash - fnoMarginUsd(st.fno, prices))}` };
        }
        const label = contractLabel(contract);
        const msg = `${side === 'buy' ? 'Bought' : 'Sold'} ${lots} lot${lots > 1 ? 's' : ''} ${label} @ ₹${priceInr.toFixed(2)}`;
        set({
          cash,
          fno,
          realized: st.realized + realisedInr / fx,
          txns: [{ id: uid(), kind: 'fno' as const, symbol: label, qty: lots * u.lot, price: priceInr, amount: cashFlowInr / fx, pnl: closing ? realisedInr / fx : undefined, t: Date.now() }, ...st.txns].slice(0, 300),
          notifications: [{ id: uid(), title: 'F&O order executed', body: msg, t: Date.now(), read: false, kind: 'order' as const }, ...st.notifications].slice(0, 100),
        });
        return { ok: true, msg };
      },

      exitOption: (id, prices) => {
        const p = get().fno.find((x) => x.id === id);
        if (!p) return { ok: false, msg: 'Position not found' };
        const c = parseContract(id);
        const ltp = priceContract(c, prices[c.under] ?? 0, Date.now()).price;
        return get().tradeOption(c, p.qty > 0 ? 'sell' : 'buy', Math.abs(p.qty) / UNDER_MAP[c.under].lot, ltp, prices);
      },

      mfInvest: (fundId, amountInr, usdinr) => {
        const f = FUND_MAP[fundId];
        if (!f) return { ok: false, msg: 'Fund not found' };
        if (amountInr < f.minLump) return { ok: false, msg: `Minimum investment is ₹${f.minLump}` };
        const usd = amountInr / usdinr;
        const st = get();
        if (usd > st.cash - fnoMarginUsd(st.fno, usePrices.getState().prices) + 1e-6) return { ok: false, msg: `Insufficient funds: need ${fmt.usd(usd)}` };
        const nav = navAt(f, Date.now());
        const units = (amountInr * (1 - 0.00005)) / nav; // 0.005% stamp duty
        const h = st.mf[fundId];
        set({
          cash: st.cash - usd,
          mf: { ...st.mf, [fundId]: { units: (h?.units ?? 0) + units, investedInr: (h?.investedInr ?? 0) + amountInr, firstAt: h?.firstAt ?? Date.now() } },
          txns: [{ id: uid(), kind: 'mf' as const, symbol: f.name, qty: units, price: nav, amount: -usd, t: Date.now() }, ...st.txns].slice(0, 300),
        });
        return { ok: true, msg: `Invested ₹${amountInr.toLocaleString('en-IN')} in ${f.name} · ${units.toFixed(3)} units @ ₹${nav.toFixed(2)}` };
      },

      mfRedeem: (fundId, fraction, usdinr) => {
        const f = FUND_MAP[fundId];
        const st = get();
        const h = st.mf[fundId];
        if (!f || !h) return { ok: false, msg: 'No holding in this fund' };
        if (f.lockIn && Date.now() - h.firstAt < 3 * 365 * 86400e3) return { ok: false, msg: `Locked in for ${f.lockIn}` };
        const fr = Math.min(1, Math.max(0, fraction));
        const units = h.units * fr;
        const nav = navAt(f, Date.now());
        const exitLoad = f.exitLoad.startsWith('1%') && Date.now() - h.firstAt < 365 * 86400e3 ? 0.01 : 0;
        const proceedsInr = units * nav * (1 - exitLoad);
        const costInr = h.investedInr * fr;
        const pnlUsd = (proceedsInr - costInr) / usdinr;
        const mf = { ...st.mf };
        if (fr >= 0.9999) delete mf[fundId];
        else mf[fundId] = { ...h, units: h.units - units, investedInr: h.investedInr - costInr };
        set({
          cash: st.cash + proceedsInr / usdinr,
          mf,
          realized: st.realized + pnlUsd,
          txns: [{ id: uid(), kind: 'mf' as const, symbol: f.name, qty: -units, price: nav, amount: proceedsInr / usdinr, pnl: pnlUsd, held: Date.now() - h.firstAt, t: Date.now() }, ...st.txns].slice(0, 300),
        });
        return { ok: true, msg: `Redeemed ${units.toFixed(3)} units for ₹${proceedsInr.toLocaleString('en-IN', { maximumFractionDigits: 0 })}${exitLoad ? ' (1% exit load)' : ''}` };
      },

      addMfSip: (fundId, amountInr, every) =>
        set({ mfSips: [{ id: uid(), fundId, amountInr, every, nextRun: Date.now() + 4000, active: true, runs: 0 }, ...get().mfSips] }),
      toggleMfSip: (id) => set({ mfSips: get().mfSips.map((x) => (x.id === id ? { ...x, active: !x.active } : x)) }),
      removeMfSip: (id) => set({ mfSips: get().mfSips.filter((x) => x.id !== id) }),

      applyIpo: (ipoId, lots, price, upi, usdinr) => {
        const ipo = IPO_MAP[ipoId];
        if (!ipo) return { ok: false, msg: 'IPO not found' };
        if (get().ipoApps.some((a) => a.ipoId === ipoId && ['mandate', 'applied', 'allotted'].includes(a.status))) return { ok: false, msg: 'You already have an active application for this IPO' };
        if (price < ipo.bandLo || price > ipo.bandHi) return { ok: false, msg: `Bid must be within ₹${ipo.bandLo}-${ipo.bandHi}` };
        const amountInr = lots * ipo.lot * price;
        if (amountInr > 200000) return { ok: false, msg: 'Retail investors can bid up to ₹2,00,000' };
        const amountUsd = amountInr / usdinr;
        const st = get();
        if (amountUsd > st.cash - fnoMarginUsd(st.fno, usePrices.getState().prices)) return { ok: false, msg: `Insufficient funds to block ${fmt.usd(amountUsd)}` };
        const id = uid();
        set({
          cash: st.cash - amountUsd,
          ipoApps: [{ id, ipoId, lots, price, amountInr, amountUsd, upi, status: 'mandate' as const, t: Date.now(), nextAt: 0 }, ...st.ipoApps],
          txns: [{ id: uid(), kind: 'ipo' as const, symbol: ipo.symbol, qty: lots * ipo.lot, price, amount: -amountUsd, t: Date.now() }, ...st.txns].slice(0, 300),
        });
        return { ok: true, msg: `Bid placed for ${lots} lot(s) of ${ipo.name}. Approve the UPI mandate to complete.`, id };
      },

      approveMandate: (id) =>
        set({
          ipoApps: get().ipoApps.map((a) => (a.id === id && a.status === 'mandate' ? { ...a, status: 'applied' as const, nextAt: Date.now() + 40e3 } : a)),
          notifications: [{ id: uid(), title: 'IPO application submitted', body: 'UPI mandate approved. Allotment status in ~40s (demo).', t: Date.now(), read: false, kind: 'order' as const }, ...get().notifications],
        }),

      cancelIpo: (id) => {
        const st = get();
        const a = st.ipoApps.find((x) => x.id === id);
        if (!a || !['mandate', 'applied'].includes(a.status)) return;
        set({
          cash: st.cash + a.amountUsd,
          ipoApps: st.ipoApps.map((x) => (x.id === id ? { ...x, status: 'cancelled' as const } : x)),
          txns: [{ id: uid(), kind: 'refund' as const, symbol: IPO_MAP[a.ipoId]?.symbol, amount: a.amountUsd, t: Date.now() }, ...st.txns].slice(0, 300),
        });
      },

      addGtt: (g) => {
        if (!ASSET_MAP[g.symbol]) return { ok: false, msg: 'Unknown symbol' };
        if (!(g.qty > 0)) return { ok: false, msg: 'Enter a quantity' };
        if (g.kind === 'oco') {
          if (!(g.target && g.stop) || g.stop >= g.target) return { ok: false, msg: 'Stop-loss must be below the target' };
          const held = get().holdings[g.symbol]?.qty ?? 0;
          if (held < g.qty - 1e-9) return { ok: false, msg: `OCO sells need a holding: you hold ${fmt.qty(held)} ${g.symbol}` };
        } else if (!(g.trigger > 0)) return { ok: false, msg: 'Enter a trigger price' };
        set({ gtts: [{ ...g, id: uid(), status: 'active' as const, createdAt: Date.now() }, ...get().gtts] });
        return { ok: true, msg: g.kind === 'oco' ? `OCO set: target ${fmt.price(g.target as number)} / stop ${fmt.price(g.stop as number)}` : `GTT ${g.side} ${fmt.qty(g.qty)} ${g.symbol} when price goes ${g.dir} ${fmt.price(g.trigger)}` };
      },
      cancelGtt: (id) => set({ gtts: get().gtts.map((x) => (x.id === id && x.status === 'active' ? { ...x, status: 'cancelled' as const } : x)) }),

      processTick: (prices) => {
        const events: EngineEvent[] = [];
        let st = get();
        const notify = (kind: Notification['kind'], title: string, body: string) => {
          st = { ...st, notifications: [{ id: uid(), title, body, t: Date.now(), read: false, kind }, ...st.notifications].slice(0, 100) };
        };
        const apply = (patch?: Partial<AppState>) => {
          if (patch) st = { ...st, ...patch };
        };

        // 1. Pending limit / stop orders
        const orders = st.orders.map((o) => {
          if (o.status !== 'open') return o;
          const p = prices[o.symbol];
          const trig =
            o.type === 'limit'
              ? o.side === 'buy'
                ? p <= (o.limitPrice as number)
                : p >= (o.limitPrice as number)
              : o.side === 'buy'
                ? p >= (o.stopPrice as number)
                : p <= (o.stopPrice as number);
          if (!trig) return o;
          const lim = o.limitPrice as number;
          const px = o.type === 'limit' ? (o.side === 'buy' ? Math.min(p, lim) : Math.max(p, lim)) : p;
          const r = fill(st, o.symbol, o.side, o.qty, px);
          if (!r.ok) {
            events.push({ kind: 'reject', title: 'Order rejected', body: r.msg });
            notify('order', 'Order rejected', r.msg);
            return { ...o, status: 'rejected' as const, note: r.msg };
          }
          apply(r.patch);
          if (o.side === 'buy' && (o.sl || o.tp)) {
            const h = st.holdings[o.symbol];
            st = { ...st, holdings: { ...st.holdings, [o.symbol]: { ...h, sl: o.sl, tp: o.tp } } };
          }
          events.push({ kind: 'fill', title: `${o.type === 'limit' ? 'Limit' : 'Stop'} order filled`, body: r.msg });
          notify('order', 'Order filled', r.msg);
          return { ...o, status: 'filled' as const, filledAt: Date.now(), fillPrice: px };
        });
        st = { ...st, orders };

        // 2. Stop-loss / take-profit on positions
        for (const [sym, h] of Object.entries(st.holdings)) {
          const p = prices[sym];
          const hitSl = h.sl && p <= h.sl;
          const hitTp = h.tp && p >= h.tp;
          if (!hitSl && !hitTp) continue;
          const r = fill(st, sym, 'sell', h.qty, p);
          if (r.ok) {
            apply(r.patch);
            const title = hitSl ? 'Stop-loss triggered' : 'Take-profit hit';
            events.push({ kind: hitSl ? 'sl' : 'tp', title, body: r.msg });
            notify('order', title, r.msg);
          }
        }

        // 3. Price alerts
        const alerts = st.alerts.map((a) => {
          if (!a.active) return a;
          const p = prices[a.symbol];
          if ((a.cond === 'above' && p >= a.price) || (a.cond === 'below' && p <= a.price)) {
            const body = `${a.symbol} is ${a.cond} ${fmt.price(a.price)} (now ${fmt.price(p)})`;
            events.push({ kind: 'alert', title: 'Price alert', body });
            notify('alert', 'Price alert', body);
            return { ...a, active: false, triggeredAt: Date.now() };
          }
          return a;
        });
        st = { ...st, alerts };

        // 4. Recurring buys (SIP / DCA)
        const now = Date.now();
        const sips = st.sips.map((x) => {
          if (!x.active || now < x.nextRun) return x;
          const p = prices[x.symbol];
          const qty = (x.amount / (1 + FEE_RATE)) / p;
          const r = fill(st, x.symbol, 'buy', qty, p, 'sip');
          const next = { ...x, nextRun: now + EVERY_MS[x.every] };
          if (!r.ok) {
            notify('sip', 'SIP skipped', r.msg);
            return next;
          }
          apply(r.patch);
          events.push({ kind: 'sip', title: 'SIP executed', body: `Invested ${fmt.usd(x.amount)} in ${x.symbol}` });
          notify('sip', 'SIP executed', `Invested ${fmt.usd(x.amount)} in ${x.symbol}`);
          return { ...next, runs: x.runs + 1 };
        });
        st = { ...st, sips };

        // 5. GTT triggers (good-till-triggered, valid 1 year)
        const gtts = st.gtts.map((g) => {
          if (g.status !== 'active') return g;
          const p = prices[g.symbol];
          if (now - g.createdAt > 365 * 86400e3) return { ...g, status: 'cancelled' as const, note: 'Expired' };
          let side: Side | null = null;
          let why = '';
          if (g.kind === 'single') {
            if ((g.dir === 'above' && p >= g.trigger) || (g.dir === 'below' && p <= g.trigger)) {
              side = g.side;
              why = `crossed ${fmt.price(g.trigger)}`;
            }
          } else if (g.target && p >= g.target) {
            side = 'sell';
            why = `target ${fmt.price(g.target)} hit`;
          } else if (g.stop && p <= g.stop) {
            side = 'sell';
            why = `stop-loss ${fmt.price(g.stop)} hit`;
          }
          if (!side) return g;
          const r = fill(st, g.symbol, side, g.qty, p, side === 'buy' ? 'buy' : 'sell');
          if (!r.ok) {
            notify('order', 'GTT failed', r.msg);
            events.push({ kind: 'reject', title: 'GTT failed', body: r.msg });
            return { ...g, status: 'failed' as const, note: r.msg, triggeredAt: now };
          }
          apply(r.patch);
          events.push({ kind: 'fill', title: `GTT triggered · ${why}`, body: r.msg });
          notify('order', 'GTT triggered', `${why}: ${r.msg}`);
          return { ...g, status: 'triggered' as const, triggeredAt: now };
        });
        st = { ...st, gtts };

        // 6. Mutual fund SIPs
        const fx = prices.USDINR || 84;
        const mfSips = st.mfSips.map((x) => {
          if (!x.active || now < x.nextRun) return x;
          const f = FUND_MAP[x.fundId];
          const next = { ...x, nextRun: now + (x.every === 'minute' ? 60e3 : 30 * 86400e3) };
          if (!f) return next;
          const usd = x.amountInr / fx;
          if (usd > st.cash) {
            notify('sip', 'MF SIP skipped', `Insufficient funds for ${f.name}`);
            return next;
          }
          const nav = navAt(f, now);
          const units = (x.amountInr * (1 - 0.00005)) / nav;
          const h = st.mf[x.fundId];
          st = {
            ...st,
            cash: st.cash - usd,
            mf: { ...st.mf, [x.fundId]: { units: (h?.units ?? 0) + units, investedInr: (h?.investedInr ?? 0) + x.amountInr, firstAt: h?.firstAt ?? now } },
            txns: [{ id: uid(), kind: 'mf' as const, symbol: f.name, qty: units, price: nav, amount: -usd, t: now }, ...st.txns].slice(0, 300),
          };
          const body = `₹${x.amountInr.toLocaleString('en-IN')} → ${units.toFixed(3)} units of ${f.name}`;
          events.push({ kind: 'sip', title: 'MF SIP installment', body });
          notify('sip', 'MF SIP installment', body);
          return { ...next, runs: x.runs + 1 };
        });
        st = { ...st, mfSips };

        // 7. IPO lifecycle: applied -> allotment -> listing (compressed timeline for the demo)
        const ipoApps = st.ipoApps.map((a) => {
          if (!a.nextAt || now < a.nextAt) return a;
          const ipo = IPO_MAP[a.ipoId];
          if (!ipo) return a;
          if (a.status === 'applied') {
            const h = [...a.id].reduce((x, c) => x + c.charCodeAt(0), 0) % 100;
            const chance = Math.max(15, Math.min(90, 100 / Math.max(1, ipo.subscribed / 2)));
            if (h < chance) {
              notify('order', 'IPO allotted 🎉', `${ipo.name}: ${a.lots} lot(s) allotted. Listing soon.`);
              events.push({ kind: 'fill', title: 'IPO allotted', body: `${ipo.name}: ${a.lots} lot(s)` });
              return { ...a, status: 'allotted' as const, nextAt: now + 30e3 };
            }
            st = { ...st, cash: st.cash + a.amountUsd, txns: [{ id: uid(), kind: 'refund' as const, symbol: ipo.symbol, amount: a.amountUsd, t: now }, ...st.txns].slice(0, 300) };
            notify('order', 'IPO not allotted', `${ipo.name}: funds unblocked`);
            events.push({ kind: 'alert', title: 'IPO not allotted', body: `${ipo.name}: ${fmt.usd(a.amountUsd)} released` });
            return { ...a, status: 'not_allotted' as const, nextAt: 0 };
          }
          if (a.status === 'allotted') {
            const listPrice = Math.round(a.price * (1 + ipo.gmpPct / 100 + ((now % 997) / 997 - 0.5) * 0.08) * 20) / 20;
            const proceeds = (a.amountInr / a.price) * listPrice;
            const pnlUsd = (proceeds - a.amountInr) / fx;
            st = {
              ...st,
              cash: st.cash + proceeds / fx,
              realized: st.realized + pnlUsd,
              txns: [{ id: uid(), kind: 'sell' as const, symbol: ipo.symbol, qty: a.lots * ipo.lot, price: listPrice, amount: proceeds / fx, pnl: pnlUsd, held: now - a.t, t: now }, ...st.txns].slice(0, 300),
            };
            const body = `${ipo.symbol} listed at ₹${listPrice} (${fmt.pct((listPrice / a.price - 1) * 100)}) · sold on listing, ${fmt.signedUsd(pnlUsd)}`;
            notify('order', 'IPO listed', body);
            events.push({ kind: pnlUsd >= 0 ? 'tp' : 'sl', title: 'IPO listed', body });
            return { ...a, status: 'listed' as const, listPrice, pnlUsd, nextAt: 0 };
          }
          return a;
        });
        st = { ...st, ipoApps };

        // 8. Settle expired option contracts at intrinsic value
        const live = st.fno.filter((p) => parseContract(p.id).expiry > now);
        if (live.length !== st.fno.length) {
          for (const p of st.fno.filter((x) => !live.includes(x))) {
            const c = parseContract(p.id);
            const settle = priceContract(c, prices[c.under] ?? 0, now).price;
            const pnlUsd = ((settle - p.avg) * p.qty) / fx;
            st = { ...st, cash: st.cash + (p.qty * settle) / fx, realized: st.realized + pnlUsd };
            notify('order', 'Option expired', `${contractLabel(c)} settled at ₹${settle.toFixed(2)} (${fmt.signedUsd(pnlUsd)})`);
          }
          st = { ...st, fno: live };
        }

        // 9. Equity snapshot every ~5s
        const last = st.equity.at(-1);
        if (!last || now - last.t > 5000) {
          const v = st.cash + Object.entries(st.holdings).reduce((s, [k, h]) => s + h.qty * (prices[k] ?? h.avg), 0) + productsValue(st, prices, now).total;
          st = { ...st, equity: [...st.equity, { t: now, v }].slice(-360) };
        }

        set({
          cash: st.cash,
          holdings: st.holdings,
          orders: st.orders,
          txns: st.txns,
          alerts: st.alerts,
          sips: st.sips,
          notifications: st.notifications,
          equity: st.equity,
          realized: st.realized,
          gtts: st.gtts,
          mf: st.mf,
          mfSips: st.mfSips,
          ipoApps: st.ipoApps,
          fno: st.fno,
        });
        return events;
      },
    }),
    {
      name: 'tradex-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        cash: s.cash,
        holdings: s.holdings,
        orders: s.orders,
        txns: s.txns,
        watchlist: s.watchlist,
        alerts: s.alerts,
        sips: s.sips,
        notifications: s.notifications,
        equity: s.equity,
        realized: s.realized,
        settings: { ...s.settings, apiKey: '' }, // the API key lives in the encrypted vault, not AsyncStorage
        onboarded: s.onboarded,
        fno: s.fno,
        mf: s.mf,
        mfSips: s.mfSips,
        ipoApps: s.ipoApps,
        gtts: s.gtts,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        if (p.settings?.apiKey) vault.set(API_KEY_VAULT, p.settings.apiKey); // one-time migration out of AsyncStorage
        return { ...current, ...p, settings: { ...current.settings, ...(p.settings ?? {}), apiKey: current.settings.apiKey } };
      },
    },
  ),
);

/** Portfolio totals derived from holdings + live prices. */
export function computePortfolio(holdings: Record<string, Holding>, prices: Record<string, number>, open: Record<string, number>, cash: number, products = 0) {
  let value = 0;
  let cost = 0;
  let dayPnl = 0;
  const rows = Object.entries(holdings).map(([symbol, h]) => {
    const p = prices[symbol] ?? h.avg;
    const v = h.qty * p;
    const c = h.qty * h.avg;
    value += v;
    cost += c;
    dayPnl += h.qty * (p - (open[symbol] ?? p));
    return { symbol, ...h, price: p, value: v, pnl: v - c, pnlPct: ((p - h.avg) / h.avg) * 100 };
  });
  rows.sort((a, b) => b.value - a.value);
  const equity = value + cash + products;
  return {
    rows,
    value,
    cost,
    equity,
    pnl: value - cost,
    pnlPct: cost ? ((value - cost) / cost) * 100 : 0,
    dayPnl,
    dayPct: equity ? (dayPnl / (equity - dayPnl)) * 100 : 0,
  };
}
