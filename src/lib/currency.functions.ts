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
let cache: SavedRates | null = null;
let pending: Promise<ProviderRates> | undefined;

function readSaved(): SavedRates | null {
  if (cache) return cache;
  try {
    const value = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as SavedRates | null;
    if (!value || !value.value || typeof value.savedAt !== "number" || !value.value.rates) return null;
    cache = value;
    return value;
  } catch { return null; }
}

function save(value: ProviderRates): ProviderRates {
  cache = { value, savedAt: Date.now() };
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* Memory cache remains usable. */ }
  return value;
}

export async function getLiveCurrencyRates(force = false): Promise<ProviderRates> {
  const saved = readSaved();
  if (!force && saved && Date.now() - saved.savedAt < CACHE_TTL) return saved.value;
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    if (saved) return { ...saved.value, isStale: true, warning: "Çevrimdışısınız; son kaydedilen kur gösteriliyor." };
    throw new Error("Kur verisi için internet bağlantısı gerekiyor.");
  }
  if (pending) return pending;
  pending = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch("https://api.frankfurter.dev/v2/rates?base=USD&quotes=TRY,EUR,GBP,CHF", {
        headers: { Accept: "application/json" }, signal: controller.signal, cache: "no-store",
      });
      if (!response.ok) throw new Error(`Günlük kur kaynağı yanıt vermedi (${response.status}).`);
      const rows = rateRowsSchema.parse(await response.json());
      const rates = Object.fromEntries(rows.map((row) => [row.quote, row.rate]));
      const date = rows.find((row) => row.date)?.date;
      if (!Object.keys(rates).length || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) throw new Error("Kur kaynağından geçerli veri alınamadı.");
      rates.USD = 1;
      return save({ lastUpdatedAt: date, fetchedAt: new Date().toISOString(), updateIntervalSeconds: 86_400, provider: "Frankfurter", dataType: "daily_reference_blend", isStale: false, base: "USD", rates });
    } catch (error) {
      if (saved) return { ...saved.value, isStale: true, warning: "Kur servisine ulaşılamadı; son kaydedilen kur gösteriliyor." };
      throw error;
    } finally { clearTimeout(timeout); pending = undefined; }
  })();
  return pending;
}
