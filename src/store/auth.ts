import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { hashSecret, randomDigits, randomHex, safeEqual, vault } from '@/lib/secure';
import { normPhone } from '@/lib/validate';

/* ------------------------------------------------------------------ types */

export interface Kyc {
  status: 'pending' | 'in_review' | 'verified';
  aadhaarLast4?: string;
  bank?: { name: string; ifsc: string; last4: string };
  nominee?: { name: string; relation: string };
  risk?: 'Conservative' | 'Moderate' | 'Aggressive';
  segments: { equity: boolean; fno: boolean; commodity: boolean; currency: boolean };
  income?: string;
}

export interface User {
  name: string;
  email: string;
  phone: string;
  pan: string;
  clientId: string;
  createdAt: number;
  kyc: Kyc;
}

export interface SecurityPrefs {
  biometric: boolean;
  twoFA: boolean;
  autoLock: 0 | 60 | 300; // seconds in background before MPIN is required again
  blockScreenshots: boolean;
}

interface Record_ {
  user: User;
  pwSalt: string;
  pwHash: string;
  mpinSalt?: string;
  mpinHash?: string;
  prefs: SecurityPrefs;
  session: boolean;
  failed: number;
  lockUntil: number;
  mpinFailed: number;
}

export interface Activity {
  t: number;
  event: string;
  ok: boolean;
}

type OtpPurpose = 'register' | 'login' | 'reset';
interface Otp {
  purpose: OtpPurpose;
  code: string;
  expires: number;
  tries: number;
  resendAt: number;
  to: string;
}

export type AuthStatus = 'loading' | 'signedOut' | 'setupMpin' | 'locked' | 'ready';

interface Draft {
  name: string;
  email: string;
  phone: string;
  pan: string;
  password: string;
}

interface AuthState {
  status: AuthStatus;
  user: User | null;
  prefs: SecurityPrefs;
  hasAccount: boolean;
  otp: Otp | null;
  draft: Draft | null;
  resetPw: string | null;
  activity: Activity[];
  lockUntil: number;
  biometricAvailable: boolean;

  init: () => Promise<void>;
  startRegister: (d: Draft) => Promise<{ ok: boolean; msg?: string }>;
  login: (id: string, password: string) => Promise<{ ok: boolean; msg?: string; otp?: boolean }>;
  startReset: (id: string, pan: string, newPassword: string) => Promise<{ ok: boolean; msg?: string }>;
  resendOtp: () => { ok: boolean; msg?: string };
  verifyOtp: (code: string) => Promise<{ ok: boolean; msg?: string; next?: 'mpin' | 'home' | 'login' }>;
  cancelOtp: () => void;
  setMpin: (pin: string) => Promise<void>;
  unlockWithMpin: (pin: string) => Promise<{ ok: boolean; msg?: string }>;
  unlockWithBiometric: () => Promise<boolean>;
  checkMpin: (pin: string) => Promise<boolean>;
  changePassword: (current: string, next: string) => Promise<{ ok: boolean; msg?: string }>;
  lock: () => void;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updatePrefs: (p: Partial<SecurityPrefs>) => Promise<void>;
  updateUser: (u: Partial<User>) => Promise<void>;
  updateKyc: (k: Partial<Kyc>) => Promise<void>;
}

/* ------------------------------------------------------------------ constants */

const KEY = 'tradex.auth.v1';
const ACT_KEY = 'tradex.activity.v1';
export const OTP_TTL = 120e3;
const OTP_MAX_TRIES = 5;
const OTP_RESEND = 30e3;
const PW_MAX_FAILS = 5;
const PW_LOCK_MS = 5 * 60e3;
const MPIN_MAX_FAILS = 5;

/** Built-in demo login (paper trading only). Created on first use on any device. */
export const DEMO = { email: 'demo@tradex.app', password: 'Demo@Trade2026', mpin: '2468', name: 'Demo Trader', phone: '9999999999', pan: 'ABCPD1234E' };

const DEFAULT_PREFS: SecurityPrefs = { biometric: false, twoFA: true, autoLock: 60, blockScreenshots: false };

/** Hook used by the UI to show the demo OTP (no SMS gateway in a device-only app). */
let onOtp: ((code: string, to: string) => void) | null = null;
export const setOtpListener = (fn: typeof onOtp) => {
  onOtp = fn;
};

const deviceName = () => (Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Android phone' : 'Web browser');

/* ------------------------------------------------------------------ store */

export const useAuth = create<AuthState>((set, get) => {
  let rec: Record_ | null = null;

  const save = async () => {
    if (rec) await vault.setJSON(KEY, rec);
  };
  const log = (event: string, ok = true) => {
    const activity = [{ t: Date.now(), event: `${event} · ${deviceName()}`, ok }, ...get().activity].slice(0, 25);
    set({ activity });
    vault.setJSON(ACT_KEY, activity);
  };
  const issueOtp = (purpose: OtpPurpose, to: string) => {
    const code = randomDigits(6);
    const now = Date.now();
    set({ otp: { purpose, code, expires: now + OTP_TTL, tries: 0, resendAt: now + OTP_RESEND, to } });
    onOtp?.(code, to);
  };
  const matches = (id: string) => {
    if (!rec) return false;
    const v = id.trim().toLowerCase();
    return v === rec.user.email.toLowerCase() || normPhone(v) === rec.user.phone || v === rec.user.clientId.toLowerCase();
  };

  return {
    status: 'loading',
    user: null,
    prefs: DEFAULT_PREFS,
    hasAccount: false,
    otp: null,
    draft: null,
    resetPw: null,
    activity: [],
    lockUntil: 0,
    biometricAvailable: false,

    init: async () => {
      rec = await vault.getJSON<Record_>(KEY);
      const activity = (await vault.getJSON<Activity[]>(ACT_KEY)) ?? [];
      let bio = false;
      if (Platform.OS !== 'web') {
        try {
          bio = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
        } catch {}
      }
      if (!rec) return set({ status: 'signedOut', hasAccount: false, activity, biometricAvailable: bio });
      const status: AuthStatus = !rec.session ? 'signedOut' : rec.mpinHash ? 'locked' : 'setupMpin';
      set({ status, user: rec.user, prefs: rec.prefs, hasAccount: true, activity, lockUntil: rec.lockUntil, biometricAvailable: bio });
    },

    startRegister: async (d) => {
      if (rec) {
        const same = rec.user.email.toLowerCase() === d.email.trim().toLowerCase();
        if (same) return { ok: false, msg: 'An account with this email already exists on this device. Log in instead.' };
      }
      set({ draft: { ...d, email: d.email.trim().toLowerCase(), phone: normPhone(d.phone), pan: d.pan.trim().toUpperCase(), name: d.name.trim() } });
      issueOtp('register', `+91 ${normPhone(d.phone)}`);
      return { ok: true };
    },

    login: async (id, password) => {
      if (!rec && id.trim().toLowerCase() === DEMO.email && password === DEMO.password) {
        const pwSalt = randomHex();
        const mpinSalt = randomHex();
        const user: User = {
          name: DEMO.name,
          email: DEMO.email,
          phone: DEMO.phone,
          pan: DEMO.pan,
          clientId: 'TXDEMO1',
          createdAt: Date.now(),
          kyc: { status: 'verified', aadhaarLast4: '2346', risk: 'Moderate', bank: { name: 'Demo Bank', ifsc: 'DEMO0000001', last4: '4321' }, nominee: { name: 'Demo Nominee', relation: 'Parent' }, segments: { equity: true, fno: true, commodity: true, currency: true } },
        };
        rec = {
          user,
          pwSalt,
          pwHash: await hashSecret(DEMO.password, pwSalt),
          mpinSalt,
          mpinHash: await hashSecret(DEMO.mpin, mpinSalt),
          prefs: { ...DEFAULT_PREFS, twoFA: false },
          session: true,
          failed: 0,
          lockUntil: 0,
          mpinFailed: 0,
        };
        await save();
        log('Demo account created');
        set({ status: 'ready', user, prefs: rec.prefs, hasAccount: true });
        return { ok: true };
      }
      if (!rec || !matches(id)) {
        // identical wording for unknown user and wrong password: no account enumeration
        await hashSecret(password, 'timing-pad');
        return { ok: false, msg: 'Invalid credentials' };
      }
      const now = Date.now();
      if (rec.lockUntil > now) {
        const m = Math.ceil((rec.lockUntil - now) / 60e3);
        return { ok: false, msg: `Too many attempts. Try again in ${m} min or reset your password.` };
      }
      const h = await hashSecret(password, rec.pwSalt);
      if (!safeEqual(h, rec.pwHash)) {
        rec.failed += 1;
        const left = PW_MAX_FAILS - rec.failed;
        if (left <= 0) {
          rec.lockUntil = now + PW_LOCK_MS;
          rec.failed = 0;
        }
        await save();
        set({ lockUntil: rec.lockUntil });
        log('Failed login', false);
        return { ok: false, msg: left > 0 ? `Invalid credentials · ${left} attempt${left > 1 ? 's' : ''} left` : 'Account locked for 5 minutes after too many attempts' };
      }
      rec.failed = 0;
      rec.lockUntil = 0;
      await save();
      if (rec.prefs.twoFA) {
        issueOtp('login', `+91 •••••${rec.user.phone.slice(-4)}`);
        return { ok: true, otp: true };
      }
      rec.session = true;
      await save();
      log('Logged in');
      set({ status: rec.mpinHash ? 'ready' : 'setupMpin', user: rec.user, prefs: rec.prefs, hasAccount: true });
      return { ok: true };
    },

    startReset: async (id, pan, newPassword) => {
      if (!rec || !matches(id) || rec.user.pan !== pan.trim().toUpperCase()) {
        return { ok: false, msg: 'Details do not match an account on this device' };
      }
      set({ resetPw: newPassword });
      issueOtp('reset', `+91 •••••${rec.user.phone.slice(-4)}`);
      return { ok: true };
    },

    resendOtp: () => {
      const o = get().otp;
      if (!o) return { ok: false, msg: 'Session expired, start again' };
      if (Date.now() < o.resendAt) return { ok: false, msg: `Wait ${Math.ceil((o.resendAt - Date.now()) / 1000)}s to resend` };
      issueOtp(o.purpose, o.to);
      return { ok: true, msg: 'New code sent' };
    },

    cancelOtp: () => set({ otp: null, draft: null, resetPw: null }),

    verifyOtp: async (code) => {
      const o = get().otp;
      if (!o) return { ok: false, msg: 'Session expired, start again' };
      if (Date.now() > o.expires) return { ok: false, msg: 'Code expired. Tap resend.' };
      if (o.tries >= OTP_MAX_TRIES) return { ok: false, msg: 'Too many wrong codes. Request a new one.' };
      if (!safeEqual(code, o.code)) {
        set({ otp: { ...o, tries: o.tries + 1 } });
        return { ok: false, msg: `Incorrect code · ${OTP_MAX_TRIES - o.tries - 1} tries left` };
      }
      set({ otp: null });

      if (o.purpose === 'register') {
        const d = get().draft;
        if (!d) return { ok: false, msg: 'Session expired, start again' };
        const pwSalt = randomHex();
        const user: User = {
          name: d.name,
          email: d.email,
          phone: d.phone,
          pan: d.pan,
          clientId: `TX${randomDigits(6)}`,
          createdAt: Date.now(),
          kyc: { status: 'pending', segments: { equity: true, fno: false, commodity: false, currency: false } },
        };
        rec = { user, pwSalt, pwHash: await hashSecret(d.password, pwSalt), prefs: DEFAULT_PREFS, session: true, failed: 0, lockUntil: 0, mpinFailed: 0 };
        await save();
        set({ draft: null, user, prefs: rec.prefs, hasAccount: true, status: 'setupMpin', activity: [] });
        vault.setJSON(ACT_KEY, []);
        log('Account created');
        return { ok: true, next: 'mpin' };
      }
      if (!rec) return { ok: false, msg: 'Account not found' };
      if (o.purpose === 'reset') {
        const pw = get().resetPw;
        if (!pw) return { ok: false, msg: 'Session expired, start again' };
        rec.pwSalt = randomHex();
        rec.pwHash = await hashSecret(pw, rec.pwSalt);
        rec.failed = 0;
        rec.lockUntil = 0;
        rec.session = false;
        await save();
        set({ resetPw: null, lockUntil: 0 });
        log('Password reset');
        return { ok: true, next: 'login' };
      }
      rec.session = true;
      await save();
      log('Logged in (2FA)');
      set({ status: rec.mpinHash ? 'ready' : 'setupMpin', user: rec.user, prefs: rec.prefs, hasAccount: true });
      return { ok: true, next: rec.mpinHash ? 'home' : 'mpin' };
    },

    setMpin: async (pin) => {
      if (!rec) return;
      rec.mpinSalt = randomHex();
      rec.mpinHash = await hashSecret(pin, rec.mpinSalt);
      rec.mpinFailed = 0;
      await save();
      log('MPIN set');
      set({ status: 'ready' });
    },

    checkMpin: async (pin) => {
      if (!rec?.mpinHash || !rec.mpinSalt) return false;
      return safeEqual(await hashSecret(pin, rec.mpinSalt), rec.mpinHash);
    },

    unlockWithMpin: async (pin) => {
      if (!rec) return { ok: false, msg: 'No account' };
      if (await get().checkMpin(pin)) {
        rec.mpinFailed = 0;
        await save();
        set({ status: 'ready' });
        log('Unlocked with MPIN');
        return { ok: true };
      }
      rec.mpinFailed += 1;
      const left = MPIN_MAX_FAILS - rec.mpinFailed;
      log('Wrong MPIN', false);
      if (left <= 0) {
        rec.mpinFailed = 0;
        rec.session = false;
        await save();
        set({ status: 'signedOut' });
        return { ok: false, msg: 'Too many wrong MPIN attempts. Log in with your password.' };
      }
      await save();
      return { ok: false, msg: `Wrong MPIN · ${left} attempt${left > 1 ? 's' : ''} left` };
    },

    unlockWithBiometric: async () => {
      if (Platform.OS === 'web' || !get().prefs.biometric) return false;
      try {
        const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock TradeX', cancelLabel: 'Use MPIN', disableDeviceFallback: true });
        if (r.success) {
          if (rec) rec.mpinFailed = 0;
          await save();
          set({ status: 'ready' });
          log('Unlocked with biometrics');
          return true;
        }
      } catch {}
      return false;
    },

    changePassword: async (current, next) => {
      if (!rec) return { ok: false, msg: 'No account' };
      if (!safeEqual(await hashSecret(current, rec.pwSalt), rec.pwHash)) {
        log('Password change failed', false);
        return { ok: false, msg: 'Current password is incorrect' };
      }
      rec.pwSalt = randomHex();
      rec.pwHash = await hashSecret(next, rec.pwSalt);
      await save();
      log('Password changed');
      return { ok: true };
    },

    lock: () => {
      if (get().status === 'ready' && rec?.mpinHash) set({ status: 'locked' });
    },

    logout: async () => {
      if (rec) {
        rec.session = false;
        await save();
      }
      log('Logged out');
      set({ status: 'signedOut', otp: null });
    },

    deleteAccount: async () => {
      rec = null;
      await vault.del(KEY);
      await vault.del(ACT_KEY);
      set({ status: 'signedOut', user: null, hasAccount: false, activity: [], prefs: DEFAULT_PREFS, otp: null });
    },

    updatePrefs: async (p) => {
      if (!rec) return;
      if (p.biometric && Platform.OS !== 'web') {
        const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirm to enable biometric unlock' }).catch(() => ({ success: false }));
        if (!r.success) return;
      }
      rec.prefs = { ...rec.prefs, ...p };
      await save();
      set({ prefs: rec.prefs });
      log(`Security setting changed (${Object.keys(p).join(', ')})`);
    },

    updateUser: async (u) => {
      if (!rec) return;
      rec.user = { ...rec.user, ...u };
      await save();
      set({ user: rec.user });
    },

    updateKyc: async (k) => {
      if (!rec) return;
      rec.user = { ...rec.user, kyc: { ...rec.user.kyc, ...k, segments: { ...rec.user.kyc.segments, ...(k.segments ?? {}) } } };
      await save();
      set({ user: rec.user });
    },
  };
});
