import { useEffect } from 'react';
import { AppState } from 'react-native';

import { haptic } from '@/lib/haptics';
import { useApp } from '@/store/app';
import { usePrices } from '@/store/prices';
import { toast } from '@/store/toast';

/**
 * Drives the simulated live market: ticks every second, then lets the trading
 * engine process pending orders, stop-loss / take-profit, alerts and SIPs.
 */
export function MarketEngine() {
  useEffect(() => {
    let active = AppState.currentState === 'active';
    const sub = AppState.addEventListener('change', (s) => {
      active = s === 'active';
    });
    const id = setInterval(() => {
      if (!active || usePrices.getState().paused) return;
      const prices = usePrices.getState().tick();
      const events = useApp.getState().processTick(prices);
      for (const e of events) {
        const kind = e.kind === 'reject' ? 'error' : e.kind === 'alert' ? 'alert' : e.kind === 'sl' ? 'error' : 'success';
        toast({ kind, title: e.title, body: e.body });
        if (kind === 'error') haptic.error();
        else if (kind === 'alert') haptic.warn();
        else haptic.success();
      }
    }, 1000);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
  return null;
}
