const SCRIPT_BLOCK = /<script\b[^>]*>[\s\S]*?<\/script\s*>/gi;
const HTML_TAG = /<[^>]*>/g;
const EVENT_ATTRIBUTE = /\bon[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
// Intentional: remove non-printable input characters before persisting user text.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const INVISIBLE_DIRECTIONAL = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

export function sanitizeText(value: unknown): string {
  return String(value ?? "")
    .replace(SCRIPT_BLOCK, " ")
    .replace(EVENT_ATTRIBUTE, " ")
    .replace(/javascript\s*:/gi, "")
    .replace(HTML_TAG, " ")
    .replace(CONTROL_CHARS, "")
    .replace(INVISIBLE_DIRECTIONAL, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function safeJsonParse<T = unknown>(raw: string): T {
  return JSON.parse(raw, (key: string, value: unknown) => {
    if (key === "__proto__" || key === "constructor" || key === "prototype") return undefined;
    return typeof value === "string" ? sanitizeText(value) : value;
  }) as T;
}

export function clearClientStorage(): void {
  // Remove only cached account data. Full storage clears also delete user
  // preferences, auth-flow state, and device-local encrypted bank vaults.
  try {
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key?.startsWith("saha_cache_")) localStorage.removeItem(key);
    }
  } catch { /* storage can be disabled */ }
}

export function userCacheKey(userId: string, name: string): string {
  return `saha_cache_${userId}_${name}`;
}

export function installAppGuards(): void {
  // Compatibility export: app-wide DOM/event guards are intentionally disabled.
}

export function isValidTurkishIban(value: string): boolean {
  const iban = value.replace(/[\s-]/g, "").toUpperCase();
  if (!/^TR\d{24}$/.test(iban)) return false;
  const rearranged = `${iban.slice(4)}${iban.slice(0, 4)}`;
  let remainder = 0;
  for (const char of rearranged) {
    const digits = char >= "A" && char <= "Z" ? String(char.charCodeAt(0) - 55) : char;
    for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}

export const isPositiveAmount = (value: number): boolean => Number.isFinite(value) && value > 0;
