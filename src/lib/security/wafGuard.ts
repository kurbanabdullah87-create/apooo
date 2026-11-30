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

const trustedSuffixes = [
  ".supabase.co", ".googleapis.com", ".youtube.com", ".youtube-nocookie.com", ".ytimg.com",
];
const trustedHosts = new Set([
  "challenges.cloudflare.com", "api.frankfurter.dev", "api.fxapi.com",
  "api.open-meteo.com", "geocoding-api.open-meteo.com",
]);

export function installFetchFirewall() {
  if (typeof window === "undefined" || window.fetch.name === "sahaFetchFirewall") return;
  const originalFetch = window.fetch.bind(window);
  const protectedFetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const requestUrl = input instanceof Request ? input.url : String(input);
    const url = new URL(requestUrl, window.location.origin);
    const trustedDataImage = url.protocol === "data:" && /^data:image\/(?:png|jpeg|webp);/i.test(requestUrl);
    const trusted = trustedDataImage || url.origin === window.location.origin || trustedHosts.has(url.hostname) || trustedSuffixes.some((suffix) => url.hostname.endsWith(suffix));
    if (url.protocol !== "https:" && url.origin !== window.location.origin && !trustedDataImage) return Promise.reject(new TypeError("Güvenli olmayan dış bağlantı engellendi."));
    if (!trusted) return Promise.reject(new TypeError("İzin verilmeyen dış bağlantı engellendi."));
    return originalFetch(input, init);
  }) as typeof window.fetch;
  Object.defineProperty(protectedFetch, "name", { value: "sahaFetchFirewall" });
  window.fetch = protectedFetch;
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
