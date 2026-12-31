const KEY = "frankfurter-usd-v1";
const QUOTES = ["TRY", "EUR", "GBP", "CHF"];
const FRESH_MS = 30 * 60_000;
const MAX_AGE_MS = 7 * 86_400_000;

function validSnapshot(value, now) {
  if (!value || value.provider !== "Frankfurter" || value.base !== "USD" ||
      value.dataType !== "daily_reference_blend" || value.rates?.USD !== 1) return false;
  const date = value.lastUpdatedAt;
  const fetched = Date.parse(value.fetchedAt);
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date &&
    date <= new Date(now).toISOString().slice(0, 10) && Number.isFinite(fetched) &&
    fetched <= now && now - fetched <= MAX_AGE_MS && QUOTES.every((quote) =>
      Number.isFinite(value.rates?.[quote]) && value.rates[quote] > 0 && value.rates[quote] <= 1_000_000);
}

function response(value, stale = false, storage = "provider") {
  return Response.json({ ...value, isStale: stale, ...(stale ? { warning: "Kur kaynağına ulaşılamadı; son kayıt gösteriliyor." } : {}) }, {
    headers: { "Cache-Control": stale ? "no-store" : "public, max-age=900", "X-Content-Type-Options": "nosniff", "X-Rate-Storage": storage },
  });
}

// Only public, fixed-provider data enters either cache. No session headers are forwarded.
async function neonStore(url) {
  const { neon } = await import("@neondatabase/serverless");
  const connect = () => neon(url, { fetchOptions: { signal: AbortSignal.timeout(1800) } });
  return {
    async read() {
      const sql = connect();
      const rows = await sql`SELECT snapshot FROM public.fx_public_snapshots WHERE snapshot_key = ${KEY}`;
      return rows[0]?.snapshot ?? null;
    },
    async write(value) {
      const sql = connect();
      await sql`INSERT INTO public.fx_public_snapshots (snapshot_key, snapshot, updated_at)
        VALUES (${KEY}, ${JSON.stringify(value)}::jsonb, now())
        ON CONFLICT (snapshot_key) DO UPDATE SET snapshot = EXCLUDED.snapshot, updated_at = now()`;
    },
  };
}

export async function handlePublicRates(request, env = {}, ctx, deps = {}) {
  const url = new URL(request.url);
  if (url.pathname !== "/__rates" || url.search || request.method !== "GET") {
    return new Response("Not found", { status: 404 });
  }
  const now = deps.now?.() ?? Date.now();
  const cache = deps.cache ?? (typeof caches !== "undefined" ? caches.default : undefined);
  const cacheKey = new Request(`${url.origin}/__rates-cache-v3`);
  try {
    const cached = await cache?.match(cacheKey);
    if (cached) return cached;
  } catch { /* Cache failure must not block the provider. */ }
  let store;
  let previous;
  if (env.NEON_DATABASE_URL || deps.store) {
    try {
      store = deps.store ?? await neonStore(env.NEON_DATABASE_URL);
      previous = await store.read();
      if (!validSnapshot(previous, now)) previous = null;
    } catch { /* Neon is optional; the provider remains available. */ }
  }
  if (previous && now - Date.parse(previous.fetchedAt) < FRESH_MS) {
    const result = response(previous, false, "neon");
    try { await cache?.put(cacheKey, result.clone()); } catch { /* Edge cache is optional. */ }
    return result;
  }
  try {
    const date = new Date(now).toISOString().slice(0, 10);
    const upstream = await (deps.fetch ?? fetch)(`https://api.frankfurter.dev/v2/rates?base=USD&quotes=TRY,EUR,GBP,CHF&date=${date}`, {
      headers: { Accept: "application/json" }, signal: AbortSignal.timeout(7000),
    });
    if (!upstream.ok) throw new Error("Provider unavailable");
    const rows = await upstream.json();
    if (!Array.isArray(rows)) throw new Error("Invalid provider response");
    const selected = rows.filter((row) => row?.base === "USD" && QUOTES.includes(row.quote));
    const dates = selected.map((row) => row.date).sort();
    const value = {
      lastUpdatedAt: dates[0], fetchedAt: new Date(now).toISOString(), updateIntervalSeconds: 86400,
      provider: "Frankfurter", dataType: "daily_reference_blend", isStale: false, base: "USD",
      rates: { USD: 1, ...Object.fromEntries(selected.map((row) => [row.quote, row.rate])) },
    };
    if (!validSnapshot(value, now) || dates.some((date) => date !== dates[0])) throw new Error("Invalid rates");
    const result = response(value);
    const save = (async () => {
      let cached = result.clone();
      if (store) {
        try {
          await store.write(value);
          cached = response(value, false, "neon");
        } catch { /* The provider and edge cache remain usable if Neon is unavailable. */ }
      }
      try { await cache?.put(cacheKey, cached); } catch { /* Edge cache is optional. */ }
    })();
    if (ctx?.waitUntil) ctx.waitUntil(save); else await save;
    return result;
  } catch {
    if (previous) return response(previous, true, "neon");
    return Response.json({ error: "Kur kaynağına ulaşılamadı." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
