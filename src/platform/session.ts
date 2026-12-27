import * as SecureStore from 'expo-secure-store';
/** Keeps the sign-in in the phone's keychain, in pieces because each entry has a size limit. */
const N = 1800, opt = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const k = (key: string, i: number | string) => `${key.replace(/[^\w.-]/g, '_')}.${i}`;
export const vault = {
  getItem: async (key: string) => { const n = Number(await SecureStore.getItemAsync(k(key, 'n'), opt)); if (!n) return null; const p = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(k(key, i), opt))); return p.some((x) => x === null) ? null : p.join(''); },
  setItem: async (key: string, v: string) => { const n = Math.ceil(v.length / N); for (let i = 0; i < n; i++) await SecureStore.setItemAsync(k(key, i), v.slice(i * N, (i + 1) * N), opt); await SecureStore.setItemAsync(k(key, 'n'), String(n), opt); },
  removeItem: async (key: string) => { const n = Number(await SecureStore.getItemAsync(k(key, 'n'), opt)); await SecureStore.deleteItemAsync(k(key, 'n'), opt); for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(k(key, i), opt); },
};
