/** Input validators used across sign-up, KYC, payments. All run locally before anything is stored. */

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

/** Indian mobile: 10 digits starting 6-9 (optional +91 / 0 prefix). */
export const normPhone = (s: string) => s.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
export const isPhone = (s: string) => /^[6-9]\d{9}$/.test(normPhone(s));

/** PAN: 5 letters, 4 digits, 1 letter; 4th char is the holder type (P = individual). */
export const isPan = (s: string) => /^[A-Z]{3}[ABCFGHLJPT][A-Z]\d{4}[A-Z]$/.test(s.trim().toUpperCase());

export const isIfsc = (s: string) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(s.trim().toUpperCase());
export const isUpi = (s: string) => /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(s.trim());
export const isAccount = (s: string) => /^\d{9,18}$/.test(s.trim());

/** Aadhaar uses the Verhoeff checksum; validates the 12-digit number without any network call. */
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
export function isAadhaar(s: string) {
  const n = s.replace(/\s/g, '');
  if (!/^[2-9]\d{11}$/.test(n)) return false;
  let c = 0;
  n.split('')
    .reverse()
    .forEach((d, i) => {
      c = D[c][P[i % 8][Number(d)]];
    });
  return c === 0;
}

export interface PwCheck {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  rules: { ok: boolean; text: string }[];
  valid: boolean;
}

const COMMON = ['password', '12345678', 'qwerty', 'trader', 'letmein', 'welcome', 'admin', 'iloveyou'];

export function checkPassword(pw: string, ctx: string[] = []): PwCheck {
  const lower = pw.toLowerCase();
  const rules = [
    { ok: pw.length >= 8, text: 'At least 8 characters' },
    { ok: /[a-z]/.test(pw) && /[A-Z]/.test(pw), text: 'Upper and lower case letters' },
    { ok: /\d/.test(pw), text: 'At least one number' },
    { ok: /[^A-Za-z0-9]/.test(pw), text: 'At least one symbol' },
    {
      ok: pw.length > 0 && !COMMON.some((c) => lower.includes(c)) && !ctx.filter((c) => c.length >= 3).some((c) => lower.includes(c.toLowerCase())),
      text: 'Not a common word, your name or email',
    },
  ];
  const passed = rules.filter((r) => r.ok).length;
  const score = (pw.length === 0 ? 0 : Math.max(1, Math.min(4, passed - 1 + (pw.length >= 12 ? 1 : 0)))) as PwCheck['score'];
  return { score, label: ['', 'Weak', 'Fair', 'Good', 'Strong'][score], rules, valid: rules.every((r) => r.ok) };
}

export const maskEmail = (e: string) => e.replace(/^(.{2}).*(@.*)$/, (_, a, b) => `${a}•••${b}`);
export const maskPhone = (p: string) => `•••••${normPhone(p).slice(-4)}`;
