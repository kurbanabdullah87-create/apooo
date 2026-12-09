import { APP_NAME } from "@/config/app";

const encoder = new TextEncoder();
export async function hashPin(pin: string, salt: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(salt + ":" + pin));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function savePin(user: string, pin: string) {
  if (!/^\d{4}$/.test(pin)) throw new Error("PIN 4 rakam olmalı");
  const salt = crypto.randomUUID();
  localStorage.setItem(
    "saha-lock:" + user,
    JSON.stringify({ salt, hash: await hashPin(pin, salt) }),
  );
}
export async function savePattern(user: string, pattern: string) {
  if (!/^(?:[0-8]){4,9}$/.test(pattern) || new Set(pattern).size !== pattern.length) throw new Error("Desen en az 4 farklı noktadan oluşmalı");
  const salt = crypto.randomUUID();
  localStorage.setItem(`saha-pattern:${user}`, JSON.stringify({ salt, hash: await hashPin(pattern, salt) }));
}
const pinLockKey = (user: string) => `saha-pin-lock:${user}`;
export function getPinLockout(user: string) {
  try {
    const state = JSON.parse(localStorage.getItem(pinLockKey(user)) ?? "null") as { failures?: number; until?: number } | null;
    return { failures: Math.max(0, Number(state?.failures) || 0), remainingMs: Math.max(0, (Number(state?.until) || 0) - Date.now()) };
  } catch { return { failures: 0, remainingMs: 0 }; }
}
export async function verifyPin(user: string, pin: string) {
  const state = getPinLockout(user);
  if (state.remainingMs > 0) return false;
  type PinRecord = { salt?: unknown; hash?: unknown };
  let data: PinRecord | null = null;
  try { data = JSON.parse(localStorage.getItem("saha-lock:" + user) ?? "null") as PinRecord | null; } catch { /* Treat damaged local state as a failed attempt. */ }
  const valid = Boolean(data && typeof data.salt === "string" && typeof data.hash === "string" && (await hashPin(pin, data.salt)) === data.hash);
  if (valid) { localStorage.removeItem(pinLockKey(user)); return true; }
  const failures = state.failures + 1;
  const until = failures >= 5 ? Date.now() + Math.min(15 * 60_000, 60_000 * 2 ** Math.floor((failures - 5) / 2)) : 0;
  localStorage.setItem(pinLockKey(user), JSON.stringify({ failures, until }));
  return false;
}
export async function verifyPattern(user: string, pattern: string) {
  const state = getPinLockout(user);
  if (state.remainingMs > 0) return false;
  type Record = { salt?: unknown; hash?: unknown };
  let data: Record | null = null;
  try { data = JSON.parse(localStorage.getItem(`saha-pattern:${user}`) ?? "null") as Record | null; } catch { /* damaged state is a failed attempt */ }
  const valid = Boolean(data && typeof data.salt === "string" && typeof data.hash === "string" && (await hashPin(pattern, data.salt)) === data.hash);
  if (valid) { localStorage.removeItem(pinLockKey(user)); return true; }
  const failures = state.failures + 1;
  const until = failures >= 5 ? Date.now() + Math.min(15 * 60_000, 60_000 * 2 ** Math.floor((failures - 5) / 2)) : 0;
  localStorage.setItem(pinLockKey(user), JSON.stringify({ failures, until }));
  return false;
}
function bufferFromB64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
export async function registerBiometric(user: string) {
  if (!window.PublicKeyCredential) throw new Error("Bu cihaz biyometrik kilidi desteklemiyor");
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: APP_NAME, id: location.hostname },
      user: { id: encoder.encode(user), name: user, displayName: APP_NAME },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;
  if (!credential) throw new Error("Cihaz doğrulaması tamamlanmadı");
  localStorage.setItem(
    "saha-biometric:" + user,
    btoa(String.fromCharCode(...new Uint8Array(credential.rawId))),
  );
}
export async function verifyBiometric(user: string) {
  const id = localStorage.getItem("saha-biometric:" + user);
  if (!id) return false;
  const cred = await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rpId: location.hostname,
      allowCredentials: [{ type: "public-key", id: bufferFromB64(id) }],
      userVerification: "required",
      timeout: 60000,
    },
  });
  return Boolean(cred);
}
