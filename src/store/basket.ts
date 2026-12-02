import { create } from 'zustand';

import type { Leg } from '@/lib/options';

/** Strategy-builder basket (session only). */
interface BasketState {
  legs: Leg[];
  add: (l: Leg) => void;
  set: (legs: Leg[]) => void;
  update: (id: string, patch: Partial<Leg>) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useBasket = create<BasketState>((set, get) => ({
  legs: [],
  add: (l) => {
    const ex = get().legs.find((x) => x.id === l.id);
    set({ legs: ex ? get().legs.map((x) => (x.id === l.id ? { ...x, lots: x.lots + l.lots } : x)) : [...get().legs, l] });
  },
  set: (legs) => set({ legs }),
  update: (id, patch) => set({ legs: get().legs.map((x) => (x.id === id ? { ...x, ...patch } : x)) }),
  remove: (id) => set({ legs: get().legs.filter((x) => x.id !== id) }),
  clear: () => set({ legs: [] }),
}));
