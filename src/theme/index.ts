import { Platform } from 'react-native';

export const C = {
  bg: '#05060A',
  bg2: '#0B0D14',
  card: '#11141D',
  card2: '#171B27',
  border: '#232838',
  text: '#F4F6FB',
  text2: '#9AA3B8',
  text3: '#5E6780',
  up: '#16E08A',
  upDim: 'rgba(22,224,138,0.14)',
  down: '#FF4D6A',
  downDim: 'rgba(255,77,106,0.14)',
  accent: '#7C5CFF',
  accent2: '#00D4FF',
  accentDim: 'rgba(124,92,255,0.16)',
  gold: '#FFC94D',
  white: '#FFFFFF',
} as const;

export const G = {
  hero: ['#2A1B6B', '#14102E', '#05060A'] as const,
  accent: ['#7C5CFF', '#00D4FF'] as const,
  up: ['#16E08A', '#00B37A'] as const,
  down: ['#FF4D6A', '#D4204A'] as const,
  card: ['#1A1F2E', '#11141D'] as const,
  gold: ['#FFC94D', '#FF8A3D'] as const,
};

export const R = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 } as const;
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

export const fmt = {
  usd(v: number, digits?: number) {
    const d = digits ?? (Math.abs(v) < 1 ? 4 : 2);
    const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return `${v < 0 ? '-' : ''}$${s}`;
  },
  price(v: number) {
    const d = v < 1 ? 4 : v < 10 ? 3 : 2;
    return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  },
  pct(v: number) {
    return `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
  },
  signedUsd(v: number) {
    return `${v >= 0 ? '+' : '-'}${fmt.usd(Math.abs(v))}`;
  },
  compact(v: number) {
    const a = Math.abs(v);
    if (a >= 1e12) return `${(v / 1e12).toFixed(2)}T`;
    if (a >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
    if (a >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
    if (a >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
    return v.toFixed(0);
  },
  inr(v: number, digits = 2) {
    const s = Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return `${v < 0 ? '-' : ''}₹${s}`;
  },
  lakh(v: number) {
    const a = Math.abs(v);
    if (a >= 1e7) return `${(v / 1e7).toFixed(2)} Cr`;
    if (a >= 1e5) return `${(v / 1e5).toFixed(2)} L`;
    if (a >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
    return v.toFixed(0);
  },
  qty(v: number) {
    return v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(3).replace(/\.?0+$/, '') : v.toFixed(6).replace(/\.?0+$/, '');
  },
  time(t: number) {
    return new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  },
};

export const trendColor = (v: number) => (v >= 0 ? C.up : C.down);
