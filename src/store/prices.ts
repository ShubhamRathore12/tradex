import { create } from 'zustand';

import { ASSETS, ASSET_MAP } from '@/data/assets';
import { generateCandles, nextPrice } from '@/lib/market';

const SPARK_LEN = 48;

interface PriceState {
  prices: Record<string, number>;
  open: Record<string, number>;
  high: Record<string, number>;
  low: Record<string, number>;
  spark: Record<string, number[]>;
  lastTick: number;
  paused: boolean;
  tick: () => Record<string, number>;
  setPaused: (p: boolean) => void;
}

function seed() {
  const prices: Record<string, number> = {};
  const open: Record<string, number> = {};
  const high: Record<string, number> = {};
  const low: Record<string, number> = {};
  const spark: Record<string, number[]> = {};
  for (const a of ASSETS) {
    const p = a.base;
    const day = generateCandles(a.symbol, '1D', p);
    prices[a.symbol] = p;
    open[a.symbol] = day[0].o;
    high[a.symbol] = Math.max(...day.map((c) => c.h));
    low[a.symbol] = Math.min(...day.map((c) => c.l));
    spark[a.symbol] = day.slice(-SPARK_LEN).map((c) => c.c);
  }
  return { prices, open, high, low, spark };
}

export const usePrices = create<PriceState>((set, get) => ({
  ...seed(),
  lastTick: Date.now(),
  paused: false,
  setPaused: (paused) => set({ paused }),
  tick: () => {
    const s = get();
    const prices = { ...s.prices };
    const spark = { ...s.spark };
    const high = { ...s.high };
    const low = { ...s.low };
    for (const sym in prices) {
      const p = nextPrice(ASSET_MAP[sym], prices[sym]);
      prices[sym] = p;
      const arr = spark[sym].slice(1);
      arr.push(p);
      spark[sym] = arr;
      if (p > high[sym]) high[sym] = p;
      if (p < low[sym]) low[sym] = p;
    }
    set({ prices, spark, high, low, lastTick: Date.now() });
    return prices;
  },
}));

export const usePrice = (sym: string) => usePrices((s) => s.prices[sym] ?? 0);
export const useChange = (sym: string) =>
  usePrices((s) => {
    const p = s.prices[sym];
    const o = s.open[sym];
    return o ? ((p - o) / o) * 100 : 0;
  });
export const useSpark = (sym: string) => usePrices((s) => s.spark[sym]);
export const changePct = (sym: string) => {
  const s = usePrices.getState();
  return ((s.prices[sym] - s.open[sym]) / s.open[sym]) * 100;
};
