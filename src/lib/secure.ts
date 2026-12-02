import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Encrypted key-value storage.
 * iOS: Keychain, Android: Keystore-backed EncryptedSharedPreferences (via expo-secure-store).
 * Web has no secure enclave: values fall back to localStorage, so treat web as a demo surface only.
 */
const web = Platform.OS === 'web';
const OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const vault = {
  async get(key: string): Promise<string | null> {
    try {
      if (web) return globalThis.localStorage?.getItem(key) ?? null;
      return await SecureStore.getItemAsync(key, OPTS);
    } catch {
      return null;
    }
  },
  async set(key: string, value: string) {
    try {
      if (web) globalThis.localStorage?.setItem(key, value);
      else await SecureStore.setItemAsync(key, value, OPTS);
    } catch {
      // storage full / unavailable: the session still works in memory
    }
  },
  async del(key: string) {
    try {
      if (web) globalThis.localStorage?.removeItem(key);
      else await SecureStore.deleteItemAsync(key, OPTS);
    } catch {}
  },
  async getJSON<T>(key: string): Promise<T | null> {
    const raw = await vault.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  setJSON(key: string, value: unknown) {
    return vault.set(key, JSON.stringify(value));
  },
};

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

export function randomHex(bytes = 16) {
  return toHex(Crypto.getRandomBytes(bytes));
}

/** Cryptographically random numeric code (OTP). */
export function randomDigits(n = 6) {
  const b = Crypto.getRandomBytes(n);
  return Array.from(b, (x) => String(x % 10)).join('');
}

const ROUNDS = 1200;

/**
 * Salted, iterated SHA-256 (key stretching). Secrets are never stored in plain text.
 * A production broker verifies credentials on its server (bcrypt/argon2 + HSM); this protects
 * the on-device copy for the offline demo account.
 */
export async function hashSecret(secret: string, salt: string): Promise<string> {
  let h = `${salt}:${secret}`;
  for (let i = 0; i < ROUNDS; i++) {
    h = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${h}${i}${salt}`);
  }
  return h;
}

/** Constant-time string comparison to avoid timing leaks. */
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
