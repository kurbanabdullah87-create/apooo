import { del, get, set } from "idb-keyval";
import type { ZodType } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { sanitizePayload } from "@/lib/security/wafGuard";
import { decryptUserCache, encryptUserCache } from "@/lib/security/cryptoVault";
import { z } from "zod";

type Pending = {
  id: string;
  user: string;
  table: string;
  action: "insert" | "update" | "delete";
  row: Record<string, unknown>;
};
let flushing = false;
let flushRequested = false;
let queueChain: Promise<unknown> = Promise.resolve();
let queueMigration: Promise<void> | undefined;
const CACHE_STEP_TIMEOUT_MS = 2_500;
function boundedCacheStep<T>(operation: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    operation,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`Yerel önbellek ${label} ${CACHE_STEP_TIMEOUT_MS / 1000} saniyede yanıt vermedi.`)), CACHE_STEP_TIMEOUT_MS)),
  ]);
}
async function userId() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let data: Awaited<ReturnType<typeof supabase.auth.getSession>>["data"];
  try {
    ({ data } = await Promise.race([
      supabase.auth.getSession(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Oturum bilgisi 6 saniyede alınamadı. Bağlantıyı kontrol edip yeniden deneyin.")), 6_000); }),
    ]));
  } finally { if (timer) clearTimeout(timer); }
  if (!data.session) throw new Error("Oturum gerekli");
  return data.session.user.id;
}
async function saveCache<T>(user: string, cacheKey: string, value: T) {
  const encrypted = await encryptUserCache(user, sanitizePayload(value));
  await set(cacheKey, encrypted);
}
async function readQueueFor(user: string) {
  if (!queueMigration) queueMigration = (async () => {
    const legacy = await get<Pending[]>("saha-queue");
    if (!Array.isArray(legacy)) return;
    const groups = new Map<string, Pending[]>();
    for (const item of legacy) if (item?.user) groups.set(item.user, [...(groups.get(item.user) ?? []), item]);
    for (const [owner, items] of groups) await set(`saha-queue:${owner}`, await encryptUserCache(owner, items));
    await del("saha-queue");
  })();
  await queueMigration;
  const key = `saha-queue:${user}`;
  const saved = await get<unknown>(key);
  const decoded = await decryptUserCache<Pending[]>(user, saved);
  if (decoded) return decoded;
  return [];
}
async function saveQueueFor(user: string, items: Pending[]) {
  await set(`saha-queue:${user}`, await encryptUserCache(user, items));
}
export async function cachedRead<T>(
  key: string,
  read: (signal: AbortSignal) => Promise<T>,
  onRefresh?: (data: T, snapshot: T) => void,
  signal?: AbortSignal,
  schema?: ZodType<T>,
): Promise<T> {
  const uid = await userId();
  const cache = "cache:" + uid + ":" + key;
  const revisionKey = `cache-write:${uid}:${key}`;
  let rawSaved: unknown;
  let saved: T | undefined;
  let cacheAvailable = true;
  try {
    rawSaved = await boundedCacheStep(get<unknown>(cache), "okuması");
    saved = await boundedCacheStep(decryptUserCache<T>(uid, rawSaved), "şifre çözmesi");
    if (saved !== undefined && schema) {
      const validated = schema.safeParse(saved);
      if (validated.success) saved = validated.data;
      else { saved = undefined; await boundedCacheStep(del(cache), "bozuk önbelleği silmesi"); }
    }
  } catch (error) {
    // A stuck IndexedDB must not keep the dashboard or forms in a permanent
    // loading state. Online reads can recover directly from Supabase below.
    if (typeof navigator !== "undefined" && !navigator.onLine) throw error;
    cacheAvailable = false;
    rawSaved = undefined;
    saved = undefined;
  }
  if (saved !== undefined && !(rawSaved && typeof rawSaved === "object" && (rawSaved as { __sahaVault?: number }).__sahaVault === 1)) {
    try { await boundedCacheStep(saveCache(uid, cache, saved), "yazması"); }
    catch (error) {
      if (typeof navigator !== "undefined" && !navigator.onLine) throw error;
      cacheAvailable = false;
    }
  }
  const online = typeof navigator === "undefined" || navigator.onLine;
  if (saved !== undefined) {
    if (online && cacheAvailable) {
      let revision: string | undefined;
      try { revision = await boundedCacheStep(get<string>(revisionKey), "sürüm bilgisini okuması"); }
      catch { return saved; }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(new DOMException("Supabase yenilemesi zaman aşımına uğradı.", "TimeoutError")), 12_000);
      const abort = () => controller.abort(signal?.reason);
      if (signal?.aborted) abort(); else signal?.addEventListener("abort", abort, { once: true });
      void read(controller.signal).then((value) => schema ? schema.parse(value) : value).then(async (data) => {
        if ((await get<string>(revisionKey)) !== revision) return;
        await boundedCacheStep(saveCache(uid, cache, data), "yenileme verisini yazması");
        onRefresh?.(data, saved);
      }).catch(() => {
        // Keep the last known data visible when a background refresh fails.
      }).finally(() => { clearTimeout(timeout); signal?.removeEventListener("abort", abort); });
    }
    return saved;
  }
  try {
    if (!online) throw new Error("offline");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(new DOMException("Supabase yanıt vermedi. İstek zaman aşımına uğradı.", "TimeoutError")), 12_000);
    const abort = () => controller.abort(signal?.reason);
    if (signal?.aborted) abort(); else signal?.addEventListener("abort", abort, { once: true });
    let data: T;
    try {
      const value = await read(controller.signal);
      data = schema ? schema.parse(value) : value;
    }
    finally { clearTimeout(timeout); signal?.removeEventListener("abort", abort); }
    if (cacheAvailable) {
      try { await boundedCacheStep(saveCache(uid, cache, data), "veriyi yazması"); }
      catch (error) {
        if (typeof navigator !== "undefined" && !navigator.onLine) throw error;
        // The online result remains useful when IndexedDB is unavailable.
      }
    }
    return data;
  } catch (e) {
    if (online) throw e;
    return [] as unknown as T;
  }
}
async function execute(p: Pending) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12_000);
  const db = supabase.from(p.table as "work_records");
  try {
    const r =
      p.action === "delete"
        ? await db.delete().eq("id", String(p.row["id"])).abortSignal(controller.signal)
        : p.action === "update"
          ? await db
              .update(p.row as never)
              .eq("id", String(p.row["id"]))
              .select("id")
              .abortSignal(controller.signal)
          : await db.upsert(p.row as never, { onConflict: "id" }).select("id").abortSignal(controller.signal);
    if (r.error) throw new Error(r.error.message);
    if (p.action !== "delete" && !r.data?.length)
      throw new Error("Kayıt güncellenemedi; erişiminizi kontrol edin.");
  } finally {
    window.clearTimeout(timeout);
  }
}
async function updateCachedRows(user: string, item: Pending) {
  const profileId = String(item.row["profile_id"] ?? "");
  const suffix = profileId ? (item.table === "work_records" ? ":" : ":profile:") + profileId : "";
  const key = item.table === "work_records" ? `work:${String(item.row["kind"])}${suffix}` : item.table + suffix;
  const cache = `cache:${user}:${key}`;
  await set(`cache-write:${user}:${key}`, crypto.randomUUID());
  const rows = await decryptUserCache<Record<string, unknown>[]>(user, await get<unknown>(cache));
  if (!rows) return;
  const existing = rows.find((row) => row["id"] === item.row["id"]);
  const next = item.action === "delete"
    ? rows.filter((row) => row["id"] !== item.row["id"])
    : [{ ...existing, ...item.row, created_at: existing?.["created_at"] ?? new Date().toISOString() }, ...rows.filter((row) => row["id"] !== item.row["id"])]
  await saveCache(user, cache, next);
}
export async function persistWrite(
  table: string,
  action: Pending["action"],
  row: Record<string, unknown>,
) {
  const parsedAction = z.enum(["insert", "update", "delete"]).safeParse(action);
  const parsedTable = z.string().regex(/^[a-z][a-z0-9_]{0,62}$/).safeParse(table);
  const parsedRow = z.record(z.string(), z.unknown()).safeParse(row);
  if (!parsedAction.success || !parsedTable.success || !parsedRow.success) throw new Error("Kayıt biçimi geçersiz.");
  if ((action === "update" || action === "delete") && (typeof row["id"] !== "string" || row["id"].length > 100)) throw new Error("Güncellenecek kayıt kimliği geçersiz.");
  try { if (JSON.stringify(row).length > 200_000) throw new Error("Kayıt boyutu izin verilen sınırı aşıyor."); }
  catch { throw new Error("Kayıt güvenli biçimde doğrulanamadı."); }
  if (typeof window !== "undefined" && window.__NATIVE_SECURITY_STATUS__?.compromised && ["transactions", "expenses", "work_records", "bank_accounts", "credit_installments"].includes(table)) {
    throw new Error("Cihaz güvenlik kontrolü nedeniyle finans kaydı engellendi.");
  }
  row = sanitizePayload(row);
  const user = await userId();
  const item: Pending = {
    id: crypto.randomUUID(),
    user,
    table,
    action,
    row: { ...row, id: row["id"] ?? crypto.randomUUID() },
  };
  const result = queueChain.then(async () => {
    const all = await readQueueFor(user);
    await saveQueueFor(user, [...all, item]);
    await updateCachedRows(user, item);
    if (document.documentElement.dataset.nativeShell === "true") void import("@/lib/native/androidBridge").then(({ triggerHaptic }) => triggerHaptic("success"));
    window.dispatchEvent(new Event("saha-queue"));
  });
  queueChain = result.catch(() => {});
  await result;
  if (navigator.onLine) void flushQueue();
}
export async function flushQueue() {
  if (!navigator.onLine) return;
  if (flushing) { flushRequested = true; return; }
  flushing = true;
  try {
    const user = await userId();
    await queueChain;
    const pending = await readQueueFor(user);
    for (const item of pending) {
      await execute(item);
      const change = queueChain.then(async () => {
        const current = await readQueueFor(user);
        await saveQueueFor(user, current.filter((p) => p.id !== item.id));
      });
      queueChain = change.catch(() => {});
      await change;
    }
    if (pending.length > 0) {
      window.dispatchEvent(new CustomEvent("saha-synced", { detail: [...new Set(pending.map((item) => item.table))] }));
    }
  } catch (e) {
    toast.error("Bekleyen kayıtlar gönderilemedi; kayıtlar cihazda korunuyor.");
  } finally {
    flushing = false;
    if (flushRequested && navigator.onLine) {
      flushRequested = false;
      queueMicrotask(() => void flushQueue());
    }
  }
}
export async function pendingCount() {
  const user = await userId();
  return (await readQueueFor(user)).length;
}
