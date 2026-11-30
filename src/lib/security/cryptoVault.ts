import { get, set } from "idb-keyval";
import { safeJsonParse } from "@/lib/security/appGuard";
import { sanitizePayload } from "@/lib/security/wafGuard";

type CipherRecord = { __sahaVault: 1; iv: string; data: string };
const encoder = new TextEncoder();
const sessionKeys = new Map<string, Promise<CryptoKey>>();

function toBase64(bytes: Uint8Array) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
}
function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}
async function sessionKey(userId: string) {
  let pending = sessionKeys.get(userId);
  if (!pending) {
    pending = (async () => {
      const keyName = `saha-vault-key:${userId}`;
      let key = await get<CryptoKey>(keyName);
      if (!key) {
        key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
        await set(keyName, key);
      }
      return key;
    })();
    sessionKeys.set(userId, pending);
  }
  return pending;
}

export async function encryptUserCache(userId: string, value: unknown): Promise<CipherRecord> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await sessionKey(userId), encoder.encode(JSON.stringify(value)));
  return { __sahaVault: 1, iv: toBase64(iv), data: toBase64(new Uint8Array(ciphertext)) };
}

export async function decryptUserCache<T>(userId: string, value: unknown): Promise<T | undefined> {
  if (!value || typeof value !== "object" || (value as Partial<CipherRecord>).__sahaVault !== 1) return sanitizePayload(value) as T | undefined;
  const record = value as CipherRecord;
  try {
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(record.iv) }, await sessionKey(userId), fromBase64(record.data));
    return safeJsonParse<T>(new TextDecoder().decode(plaintext));
  } catch {
    return undefined;
  }
}
