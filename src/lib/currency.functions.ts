import { z } from "zod";

export type ProviderRates = {
  lastUpdatedAt: string;
  fetchedAt: string;
  updateIntervalSeconds: number;
  provider: "Frankfurter";
  dataType: "daily_reference_blend";
  isStale: boolean;
  warning?: string;
  base: string;
  rates: Record<string, number>;
};

const CACHE_KEY = "saha.market-rates.v2";
const CACHE_TTL = 60 * 60_000;
type SavedRates = { value: ProviderRates; savedAt: number };
const rateRowsSchema = z.array(z.object({
  date: z.string().optional(),
  quote: z.enum(["TRY", "EUR", "GBP", "CHF"]),
  rate: z.number().finite().positive().max(1_000_000),
})).min(1);
const gatewayRatesSchema = z.object({
  lastUpdatedAt: z.string(), fetchedAt: z.string().datetime(), updateIntervalSeconds: z.number().positive(),
  provider: z.literal("Frankfurter"), dataType: z.literal("daily_reference_blend"),
  isStale: z.boolean(), warning: z.string().optional(), base: z.literal("USD"),
  rates: z.record(z.string(), z.number().finite().positive()),
});
export function isValidRateDate(value: unknown, today = new Date().toISOString().slice(0, 10)): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}
let cache: SavedRates | null = null;
let pending: Promise<ProviderRates> | undefined;

function readSaved(): SavedRates | null {
  if (cache && isValidRateDate(cache.value.lastUpdatedAt)) return cache;
  try {
    const value = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as SavedRates | null;
    if (!value || !value.value || typeof value.savedAt !== "number" || !value.value.rates || !isValidRateDate(value.value.lastUpdatedAt)) return null;
    cache = value;
    return value;
  } catch { return null; }
}

function save(value: ProviderRates): ProviderRates {
  cache = { value, savedAt: Date.now() };
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* Memory cache remains usable. */ }
  return value;
}

export async function getLiveCurrencyRates(): Promise<ProviderRates> {
  const saved = readSaved();
  if (saved && Date.now() - saved.savedAt < CACHE_TTL) return saved.value;
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    if (saved) return { ...saved.value, isStale: true, warning: "Çevrimdışısınız; son kaydedilen kur gösteriliyor." };
    throw new Error("Kur verisi için internet bağlantısı gerekiyor.");
  }
  if (pending) return pending;
  pending = (async () => {
    try {
      if (import.meta.env.VITE_CLOUDFLARE_GATEWAY === "true") {
        try {
          const response = await fetch("/__rates", { signal: AbortSignal.timeout(9000) });
          if (!response.ok) throw new Error("Kur geçidi kullanılamıyor.");
          const value = gatewayRatesSchema.parse(await response.json());
          if (!isValidRateDate(value.lastUpdatedAt) || ["USD", "TRY", "EUR", "GBP", "CHF"].some((code) => !value.rates[code])) throw new Error("Geçersiz kur.");
          if (value.isStale) return { ...value, warning: value.warning ?? "Son kaydedilen kur gösteriliyor." };
          const { warning, ...fresh } = value;
          return save(warning ? { ...fresh, warning } : fresh);
        } catch { /* Direct provider remains available if the gateway is down. */ }
      }
      const response = await fetch(`https://api.frankfurter.dev/v2/rates?base=USD&quotes=TRY,EUR,GBP,CHF&date=${new Date().toISOString().slice(0, 10)}`, {
        headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000), cache: "no-store",
      });
      if (!response.ok) throw new Error(`Günlük kur kaynağı yanıt vermedi (${response.status}).`);
      const rows = rateRowsSchema.parse(await response.json());
      const rates = Object.fromEntries(rows.map((row) => [row.quote, row.rate]));
      const date = rows.map((row) => row.date).filter((value): value is string => isValidRateDate(value)).sort()[0];
      if (!Object.keys(rates).length || !isValidRateDate(date) || rows.some((row) => !isValidRateDate(row.date))) throw new Error("Kur kaynağından geçerli veri alınamadı.");
      rates.USD = 1;
      return save({ lastUpdatedAt: date, fetchedAt: new Date().toISOString(), updateIntervalSeconds: 86_400, provider: "Frankfurter", dataType: "daily_reference_blend", isStale: false, base: "USD", rates });
    } catch (error) {
      if (saved) return { ...saved.value, isStale: true, warning: "Kur servisine ulaşılamadı; son kaydedilen kur gösteriliyor." };
      throw error;
    } finally { pending = undefined; }
  })();
  return pending;
}
