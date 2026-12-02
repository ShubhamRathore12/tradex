import { productsValue, useApp } from '@/store/app';
import { usePrices } from '@/store/prices';

/** Live USD value of F&O, mutual funds and blocked IPO money (re-renders every tick). */
export function useProducts() {
  const fno = useApp((s) => s.fno);
  const mf = useApp((s) => s.mf);
  const ipoApps = useApp((s) => s.ipoApps);
  const prices = usePrices((s) => s.prices);
  const now = usePrices((s) => s.lastTick);
  return productsValue({ fno, mf, ipoApps }, prices, now);
}
