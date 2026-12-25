import { Capacitor, registerPlugin } from "@capacitor/core";

interface SecureSession {
  getItem(options: { key: string }): Promise<{ value: string | null }>;
  setItem(options: { key: string; value: string }): Promise<void>;
  removeItem(options: { key: string }): Promise<void>;
}
const secureSession = registerPlugin<SecureSession>("SecureSession");
const nativeKeys = "saha.auth.native.keys";
let nativeBarrier: Promise<void> = Promise.resolve();
const isNative = () => typeof window !== "undefined" && Capacitor.isNativePlatform();
function nativeKeyList(): string[] {
  try { return JSON.parse(localStorage.getItem(nativeKeys) ?? "[]") as string[]; } catch { return []; }
}
function trackNativeKey(key: string, add: boolean) {
  try {
    const keys = new Set(nativeKeyList());
    if (add) keys.add(key); else keys.delete(key);
    localStorage.setItem(nativeKeys, JSON.stringify([...keys]));
  } catch { /* The session itself remains in secure storage. */ }
}
type AuthStorage = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void>; removeItem(key: string): Promise<void> };

const REMEMBER_KEY = "saha.auth.remember";

export function setRememberMe(enabled: boolean) {
  try {
    localStorage.setItem(REMEMBER_KEY, enabled ? "true" : "false");
  } catch {
    // Storage can be disabled by browser privacy settings; the session can still work in memory.
  }
  if (isNative()) {
    nativeBarrier = nativeBarrier.then(async () => {
      const keys = new Set(nativeKeyList());
      for (const storage of [localStorage, sessionStorage]) {
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (key?.startsWith("sb-") && key.endsWith("-auth-token")) keys.add(key);
        }
      }
      for (const key of keys) {
        if (enabled) {
          const value = sessionStorage.getItem(key) ?? localStorage.getItem(key);
          if (value !== null) {
            await secureSession.setItem({ key, value });
            trackNativeKey(key, true);
            sessionStorage.removeItem(key);
            localStorage.removeItem(key);
          }
        } else {
          const { value } = await secureSession.getItem({ key });
          const legacy = value ?? localStorage.getItem(key);
          if (legacy !== null) sessionStorage.setItem(key, legacy);
          await secureSession.removeItem({ key });
          localStorage.removeItem(key);
          trackNativeKey(key, false);
        }
      }
    }).catch(() => { /* Keep the original copy if migration fails. */ });
    return;
  }
  // Move an already-issued Supabase session to the selected storage immediately.
  // Otherwise a token created before the checkbox was applied can stay session-only.
  if (typeof window === "undefined") return;
  try {
    const tokenSuffix = "-auth-token";
    if (enabled) {
      for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
        const key = sessionStorage.key(index);
        if (!key?.startsWith("sb-") || !key.endsWith(tokenSuffix)) continue;
        const value = sessionStorage.getItem(key);
        if (value) localStorage.setItem(key, value);
        sessionStorage.removeItem(key);
      }
    } else {
      for (let index = localStorage.length - 1; index >= 0; index -= 1) {
        const key = localStorage.key(index);
        if (!key?.startsWith("sb-") || !key.endsWith(tokenSuffix)) continue;
        const value = localStorage.getItem(key);
        if (value) sessionStorage.setItem(key, value);
        localStorage.removeItem(key);
      }
    }
  } catch {
    // Keep the auth attempt alive if a browser blocks one of its storage backends.
  }
}

export function getRememberMe() {
  return shouldRemember();
}

function shouldRemember() {
  try {
    const setting = localStorage.getItem(REMEMBER_KEY);
    if (setting !== null) return setting === "true";
    // This is an installable, account-based field app. Persist new sessions by
    // default so closing the browser or PWA does not silently sign the user out.
    // An explicit false value still opts out for users who share their device.
    return true;
  } catch {
    return false;
  }
}

/** Keep the PKCE verifier available through the OAuth/email redirect. Persist the session only when requested. */
export function rememberedAuthStorage(previewStorage?: AuthStorage): AuthStorage | undefined {
  if (typeof window === "undefined") return undefined;
  if (isNative()) return {
    getItem: async (key) => {
      await nativeBarrier;
      const persistent = key.endsWith("-code-verifier") || shouldRemember();
      if (!persistent) {
        const session = sessionStorage.getItem(key);
        if (session !== null) return session;
      }
      let value: string | null;
      try { ({ value } = await secureSession.getItem({ key })); }
      catch { return localStorage.getItem(key) ?? sessionStorage.getItem(key); }
      if (value !== null) return value;
      const legacy = localStorage.getItem(key) ?? sessionStorage.getItem(key);
      if (legacy === null) return null;
      if (persistent) {
        await secureSession.setItem({ key, value: legacy });
        trackNativeKey(key, true);
      } else sessionStorage.setItem(key, legacy);
      localStorage.removeItem(key);
      if (persistent) sessionStorage.removeItem(key);
      return legacy;
    },
    setItem: async (key, value) => {
      await nativeBarrier;
      if (key.endsWith("-code-verifier") || shouldRemember()) {
        await secureSession.setItem({ key, value });
        trackNativeKey(key, true);
        sessionStorage.removeItem(key);
      } else {
        sessionStorage.setItem(key, value);
        await secureSession.removeItem({ key });
        trackNativeKey(key, false);
      }
      localStorage.removeItem(key);
    },
    removeItem: async (key) => {
      await nativeBarrier;
      await secureSession.removeItem({ key });
      trackNativeKey(key, false);
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    },
  };
  const persistent = previewStorage ?? localStorage;

  return {
    getItem: async (key) => {
      try {
        if (key.endsWith("-code-verifier")) return localStorage.getItem(key);
        if (shouldRemember()) return await persistent.getItem(key);
        return sessionStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: async (key, value) => {
      try {
        if (key.endsWith("-code-verifier")) {
          localStorage.setItem(key, value);
          return;
        }
        if (shouldRemember()) {
          sessionStorage.removeItem(key);
          await persistent.setItem(key, value);
        } else {
          await persistent.removeItem(key);
          sessionStorage.setItem(key, value);
        }
      } catch {
        // Supabase Auth will report a session error if the browser blocks both storage modes.
      }
    },
    removeItem: async (key) => {
      try {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
        await persistent.removeItem(key);
      } catch {
        // Clearing a disabled storage backend must not block sign-out from other backends.
      }
    },
  };
}
