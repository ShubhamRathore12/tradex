import { create } from 'zustand';

export type ToastKind = 'success' | 'error' | 'info' | 'alert';
export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  body?: string;
  ms?: number;
}

interface ToastState {
  toasts: Toast[];
  show: (t: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
}

let n = 0;
export const useToast = create<ToastState>((set) => ({
  toasts: [],
  show: (t) => {
    const id = ++n;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), t.ms ?? 3600);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));

export const toast = (t: Omit<Toast, 'id'>) => useToast.getState().show(t);
