import type { IpoStatus } from '@/store/app';
import { C } from '@/theme';

/** Fictional IPO calendar, positioned relative to "now" so there is always something open. */
export interface Ipo {
  id: string;
  name: string;
  symbol: string;
  kind: 'Mainboard' | 'SME';
  bandLo: number;
  bandHi: number;
  lot: number;
  issueSize: string;
  openOffset: number; // days from today
  closeOffset: number;
  listOffset: number;
  gmpPct: number; // estimated listing premium
  subscribed: number; // times
  about: string;
  revenue: string;
  profit: string;
  color: string;
}

export const IPOS: Ipo[] = [
  { id: 'i1', name: 'Nimbus Cloud Systems', symbol: 'NIMBUS', kind: 'Mainboard', bandLo: 412, bandHi: 434, lot: 34, issueSize: '₹1,850 Cr', openOffset: -1, closeOffset: 2, listOffset: 5, gmpPct: 18, subscribed: 12.4, about: 'Enterprise cloud and data-centre services for Indian BFSI clients.', revenue: '₹2,140 Cr', profit: '₹286 Cr', color: '#00D4FF' },
  { id: 'i2', name: 'Verdant Agro Foods', symbol: 'VERDANT', kind: 'Mainboard', bandLo: 128, bandHi: 135, lot: 111, issueSize: '₹620 Cr', openOffset: 0, closeOffset: 3, listOffset: 6, gmpPct: 9, subscribed: 3.1, about: 'Packaged staples and cold-chain logistics across 14 states.', revenue: '₹1,320 Cr', profit: '₹74 Cr', color: '#16E08A' },
  { id: 'i3', name: 'Kinetic EV Components', symbol: 'KINETIC', kind: 'SME', bandLo: 88, bandHi: 92, lot: 1200, issueSize: '₹48 Cr', openOffset: -2, closeOffset: 1, listOffset: 4, gmpPct: 42, subscribed: 86.7, about: 'Motor controllers and battery packs for two-wheeler EV makers.', revenue: '₹96 Cr', profit: '₹11 Cr', color: '#FF8A3D' },
  { id: 'i4', name: 'Harbor Finance Ltd', symbol: 'HARBOR', kind: 'Mainboard', bandLo: 296, bandHi: 312, lot: 48, issueSize: '₹2,400 Cr', openOffset: 4, closeOffset: 7, listOffset: 10, gmpPct: 6, subscribed: 0, about: 'Gold and MSME lending NBFC with 900+ branches.', revenue: '₹3,050 Cr', profit: '₹512 Cr', color: '#FFC94D' },
  { id: 'i5', name: 'Pixel Health Diagnostics', symbol: 'PIXEL', kind: 'Mainboard', bandLo: 540, bandHi: 568, lot: 26, issueSize: '₹1,120 Cr', openOffset: 8, closeOffset: 11, listOffset: 14, gmpPct: 0, subscribed: 0, about: 'Pathology lab chain with AI-assisted imaging.', revenue: '₹880 Cr', profit: '₹131 Cr', color: '#FF5C8A' },
  { id: 'i6', name: 'Orbit Space Tech', symbol: 'ORBIT', kind: 'Mainboard', bandLo: 205, bandHi: 216, lot: 69, issueSize: '₹980 Cr', openOffset: -9, closeOffset: -6, listOffset: -3, gmpPct: 31, subscribed: 54.2, about: 'Small-satellite components and launch services.', revenue: '₹410 Cr', profit: '₹38 Cr', color: '#7C5CFF' },
  { id: 'i7', name: 'Crest Hotels & Resorts', symbol: 'CREST', kind: 'Mainboard', bandLo: 160, bandHi: 168, lot: 88, issueSize: '₹740 Cr', openOffset: -14, closeOffset: -11, listOffset: -8, gmpPct: -4, subscribed: 1.6, about: 'Premium leisure hotels in Goa, Kerala and the Himalayas.', revenue: '₹690 Cr', profit: '₹52 Cr', color: '#A78BFA' },
];

export const IPO_MAP = Object.fromEntries(IPOS.map((x) => [x.id, x]));

const DAY = 86400e3;
export type IpoPhase = 'upcoming' | 'open' | 'closed' | 'listed';

/** "Today" is anchored to midnight so phases don't flicker during the day. */
export function ipoDates(ipo: Ipo, now: number) {
  const d0 = new Date(now);
  d0.setHours(0, 0, 0, 0);
  const base = d0.getTime();
  return { open: base + ipo.openOffset * DAY + 10 * 3600e3, close: base + ipo.closeOffset * DAY + 17 * 3600e3, list: base + ipo.listOffset * DAY + 10 * 3600e3 };
}

export function ipoPhase(ipo: Ipo, now: number): IpoPhase {
  const d = ipoDates(ipo, now);
  if (now < d.open) return 'upcoming';
  if (now <= d.close) return 'open';
  if (now < d.list) return 'closed';
  return 'listed';
}

export const fmtDay = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const IPO_STATUS: Record<IpoStatus, { label: string; color: string }> = {
  mandate: { label: 'Approve UPI mandate', color: C.gold },
  applied: { label: 'Applied · awaiting allotment', color: C.accent2 },
  allotted: { label: 'Allotted · listing soon', color: C.up },
  not_allotted: { label: 'Not allotted · refunded', color: C.text2 },
  listed: { label: 'Listed', color: C.up },
  cancelled: { label: 'Cancelled · refunded', color: C.text3 },
};
