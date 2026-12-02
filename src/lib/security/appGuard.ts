const SCRIPT_BLOCK = /<script\b[^>]*>[\s\S]*?<\/script\s*>/gi;
const HTML_TAG = /<[^>]*>/g;
const EVENT_ATTRIBUTE = /\bon[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
// Intentional: remove non-printable input characters before persisting user text.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function sanitizeText(value: unknown): string {
  return String(value ?? "")
    .replace(SCRIPT_BLOCK, " ")
    .replace(EVENT_ATTRIBUTE, " ")
    .replace(/javascript\s*:/gi, "")
    .replace(HTML_TAG, " ")
    .replace(CONTROL_CHARS, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function safeJsonParse<T = unknown>(raw: string): T {
  return JSON.parse(raw, (key: string, value: unknown) => {
    if (key === "__proto__" || key === "constructor") return undefined;
    return typeof value === "string" ? sanitizeText(value) : value;
  }) as T;
}

export function clearClientStorage(): void {
  try { localStorage.clear(); } catch { /* storage can be disabled */ }
  try { sessionStorage.clear(); } catch { /* storage can be disabled */ }
}

export function userCacheKey(userId: string, name: string): string {
  return `saha_cache_${userId}_${name}`;
}

export function installAppGuards(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.top !== window.self) {
    document.documentElement.replaceChildren(document.createTextNode("Bu uygulama başka bir sayfanın içinde açılamaz."));
    return;
  }
  document.documentElement.dataset.automation = String(navigator.webdriver === true);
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
