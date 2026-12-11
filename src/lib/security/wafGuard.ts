const MAX_STRING = 10_000;
const MAX_DEPTH = 10;
const dangerousString = /<\s*script\b|javascript\s*:|on(?:error|load|click|focus)\s*=|eval\s*\(|document\.cookie/gi;

export function sanitizePayload<T>(input: T): T {
  const visit = (value: unknown, depth: number): unknown => {
    if (depth > MAX_DEPTH) throw new Error("İstek verisi izin verilen iç içe geçme sınırını aşıyor.");
    if (typeof value === "string") return value.slice(0, MAX_STRING).replace(dangerousString, "");
    if (Array.isArray(value)) return value.map((item) => visit(item, depth + 1));
    if (value && typeof value === "object") {
      const safe: Record<string, unknown> = Object.create(null);
      for (const [key, item] of Object.entries(value)) {
        if (["__proto__", "constructor", "prototype"].includes(key)) continue;
        safe[key] = visit(item, depth + 1);
      }
      return safe;
    }
    return value;
  };
  return visit(input, 0) as T;
}

export function installFetchFirewall() {
  // Keep the compatibility export without patching the browser's fetch API.
}

const rateAttempts = new Map<string, number[]>();
export function checkRateLimit(actionKey: string, maxAttempts: number, windowMs: number) {
  const now = Date.now();
  let saved: number[] | undefined;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(`saha.rate.${actionKey}`) || "null");
    if (Array.isArray(parsed)) saved = parsed.filter((time): time is number => typeof time === "number" && Number.isFinite(time));
  } catch { /* Use the in-memory window. */ }
  const attempts = (saved ?? rateAttempts.get(actionKey) ?? []).filter((time) => now - time < windowMs);
  if (attempts.length >= maxAttempts) return false;
  attempts.push(now);
  rateAttempts.set(actionKey, attempts);
  try { localStorage.setItem(`saha.rate.${actionKey}`, JSON.stringify(attempts)); } catch { /* The in-memory limiter remains active. */ }
  return true;
}
