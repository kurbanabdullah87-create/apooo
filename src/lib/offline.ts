import { del, get, set, setMany } from "idb-keyval";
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
let queueRetryAt = 0;
let queueRetryDelay = 5_000;
let queueRetryTimer: number | undefined;
function deferQueueRetry() {
  if (queueRetryTimer !== undefined) return;
  queueRetryAt = Date.now() + queueRetryDelay;
  queueRetryTimer = window.setTimeout(() => {
    queueRetryTimer = undefined;
    queueRetryAt = 0;
    if (navigator.onLine) void flushQueue();
  }, queueRetryDelay);
  queueRetryDelay = Math.min(queueRetryDelay * 2, 60_000);
}
let queueMigration: Promise<void> | undefined;
const CACHE_STEP_TIMEOUT_MS = 2_500;
const READ_FRESH_MS = 5 * 60_000;
const readTimes = new Map<string, number>();
const refreshingReads = new Map<string, Promise<unknown>>();
const invalidatedReads = new Map<string, number>();
let forceReadAfter = 0;
export function refreshCachedReads() { forceReadAfter = Date.now(); }
function invalidateTableReads(user: string, table: string, row?: Record<string, unknown>) {
  const prefix = table === "work_records" ? `work:${String(row?.kind ?? "")}` : table;
  invalidatedReads.set(`cache:${user}:${prefix}`, Date.now());
}
function changeLabels(item: Pending) {
  if (item.table !== "work_records" || typeof item.row.kind !== "string") return [item.table];
  const subtype = (item.row.payload as Record<string, unknown> | undefined)?._t;
  const kind = subtype === "inventory_item" ? "inventory" : typeof subtype === "string" ? subtype : item.row.kind;
  return [item.table, `work:${kind}`];
}
function invalidatedAt(cache: string) {
  let time = forceReadAfter;
  for (const [prefix, at] of invalidatedReads) if (cache.startsWith(prefix)) time = Math.max(time, at);
  return time;
}
async function saveRemoteCache<T>(user: string, cache: string, value: T) {
  const now = Date.now();
  await setMany([[cache, await encryptUserCache(user, sanitizePayload(value))], [`read-time:${cache}`, now]]);
  readTimes.set(cache, now);
}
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
      let lastRead = readTimes.get(cache);
      if (lastRead === undefined) {
        try { lastRead = await boundedCacheStep(get<number>(`read-time:${cache}`), "güncellik bilgisini okuması"); }
        catch { return saved; }
        if (lastRead !== undefined) readTimes.set(cache, lastRead);
      }
      if (lastRead !== undefined && lastRead >= invalidatedAt(cache) && Date.now() - lastRead < READ_FRESH_MS) return saved;
      let revision: string | undefined;
      try { revision = await boundedCacheStep(get<string>(revisionKey), "sürüm bilgisini okuması"); }
      catch { return saved; }
      let request = refreshingReads.get(cache) as Promise<T> | undefined;
      if (!request) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(new DOMException("Supabase yenilemesi zaman aşımına uğradı.", "TimeoutError")), 12_000);
        request = read(controller.signal).then((value) => schema ? schema.parse(value) : value);
        refreshingReads.set(cache, request);
        void request.finally(() => { clearTimeout(timeout); refreshingReads.delete(cache); }).catch(() => {});
      }
      void request.then(async (data) => {
        if ((await get<string>(revisionKey)) !== revision) return;
        await boundedCacheStep(saveRemoteCache(uid, cache, data), "yenileme verisini yazması");
        onRefresh?.(data, saved);
      }).catch(() => {
        // Keep the last known data visible when a background refresh fails.
      });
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
      try { await boundedCacheStep(saveRemoteCache(uid, cache, data), "veriyi yazması"); }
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
class QueueRequestError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

function isPermanentQueueError(error: unknown) {
  if (!navigator.onLine || !(error instanceof QueueRequestError)) return false;
  const { status, code, message } = error;
  if (
    status === 0 || status === 408 || status === 429 || status >= 500 ||
    /^(?:PGRST30[1-3]|bad_jwt|session_(?:not_found|expired)|refresh_token_.+)$/.test(code ?? "") ||
    /abort|time.?out|timed out|failed to fetch|network error|\bjwt\b|(?:refresh|access)[_ -]token|session.*(?:expired|missing)|oturum.*yenile/i.test(message)
  ) return false;
  return (status >= 400 && status < 500) || /^23[A-Z0-9]{3}$/.test(code ?? "") || code === "42501";
}

const queueErrorToasts = new Map<string, number>();
function reportQueueError(error: unknown) {
  console.error("Bekleyen kayıt gönderilemedi", error);
  const message = error instanceof Error ? error.message : String(error);
  const now = Date.now();
  for (const [reason, shownAt] of queueErrorToasts) {
    if (now - shownAt >= 30_000) queueErrorToasts.delete(reason);
  }
  if (queueErrorToasts.has(message)) return;
  queueErrorToasts.set(message, now);
  toast.error(`Bekleyen kayıtlar gönderilemedi: ${Array.from(message).slice(0, 80).join("")}`);
}

async function execute(p: Pending) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8_000);
  const db = supabase.from(p.table as "work_records");
  try {
    const profileId = typeof p.row.profile_id === "string" ? p.row.profile_id : undefined;
    let r;
    if (p.action === "delete") {
      let query = db.delete().eq("id", String(p.row.id));
      if (profileId) query = query.eq("profile_id", profileId);
      r = await query.select("id").abortSignal(controller.signal);
    } else if (p.action === "update") {
      let query = db.update(p.row as never).eq("id", String(p.row.id));
      if (profileId) query = query.eq("profile_id", profileId);
      r = await query.select("*").abortSignal(controller.signal);
    } else {
      r = await db.upsert(p.row as never, { onConflict: "id" }).select("*").abortSignal(controller.signal);
    }
    if (r.error) throw new QueueRequestError(r.error.message, r.status, r.error.code);
    if (!r.data?.length)
      throw new QueueRequestError("Kayıt güncellenemedi; erişiminizi kontrol edin.", 403, "42501");
    return p.action === "delete" ? undefined : r.data[0] as unknown as Record<string, unknown>;
  } finally {
    window.clearTimeout(timeout);
  }
}
async function updateCachedRows(user: string, item: Pending, serverRow?: Record<string, unknown>) {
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
    : [{ ...existing, ...item.row, ...serverRow, created_at: serverRow?.["created_at"] ?? existing?.["created_at"] ?? new Date().toISOString() }, ...rows.filter((row) => row["id"] !== item.row["id"])]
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
    let synced = false;
    let serverRow: Record<string, unknown> | undefined;
    if (navigator.onLine) {
      try {
        serverRow = await execute(item);
        synced = true;
      } catch (error) {
        if (isPermanentQueueError(error)) throw error;
        deferQueueRetry();
      }
    }
    if (!synced) {
      const all = await readQueueFor(user);
      await saveQueueFor(user, [...all, item]);
    }
    try {
      await updateCachedRows(user, item, serverRow);
    } catch (error) {
      invalidateTableReads(user, table, item.row);
      console.error("Yerel kayıt önbelleği güncellenemedi", error);
    }
    if (table === "customers" && action === "delete") invalidateTableReads(user, "transactions");
    if (document.documentElement.dataset.nativeShell === "true") void import("@/lib/native/androidBridge").then(({ triggerHaptic }) => triggerHaptic("success"));
    return { synced };
  });
  queueChain = result.catch(() => {});
  const outcome = await result;
  if (outcome.synced) {
    window.dispatchEvent(new CustomEvent("saha-synced", { detail: changeLabels(item) }));
  } else {
    window.dispatchEvent(new Event("saha-queue"));
    window.dispatchEvent(new CustomEvent("saha-local-changed", { detail: changeLabels(item) }));
    if (navigator.onLine) void flushQueue();
  }
  return outcome;
}
async function readFailedQueueFor(user: string) {
  const saved = await get<unknown>(`failed-queue:${user}`);
  if (saved === undefined) return [];
  const items = await decryptUserCache<Pending[]>(user, saved);
  if (!Array.isArray(items)) throw new Error("Karantinadaki kayıtlar okunamadı.");
  return items;
}

export async function flushQueue() {
  if (!navigator.onLine) return;
  if (Date.now() < queueRetryAt) return;
  if (flushing) { flushRequested = true; return; }
  flushing = true;
  const syncedTables = new Set<string>();
  let quarantined = false;
  let deferred = false;
  try {
    const user = await userId();
    await queueChain;
    const pending = await readQueueFor(user);
    for (const item of pending) {
      let permanentFailure = false;
      try {
        await execute(item);
      } catch (error) {
        reportQueueError(error);
        if (!isPermanentQueueError(error)) { deferred = true; deferQueueRetry(); break; }
        permanentFailure = true;
      }
      const change = queueChain.then(async () => {
        const current = await readQueueFor(user);
        const remaining = current.filter((p) => p.id !== item.id);
        if (!permanentFailure) {
          await saveQueueFor(user, remaining);
          return;
        }
        const failed = await readFailedQueueFor(user);
        await setMany([
          [`failed-queue:${user}`, await encryptUserCache(user, [...failed, item])],
          [`saha-queue:${user}`, await encryptUserCache(user, remaining)],
        ]);
      });
      queueChain = change.catch(() => {});
      await change;
      if (permanentFailure) quarantined = true;
      else {
        invalidateTableReads(user, item.table, item.row);
        for (const label of changeLabels(item)) syncedTables.add(label);
      }
    }
  } catch (e) {
    reportQueueError(e);
  } finally {
    if (!deferred && queueRetryTimer === undefined) { queueRetryDelay = 5_000; queueRetryAt = 0; }
    if (quarantined) window.dispatchEvent(new Event("saha-queue"));
    if (syncedTables.size > 0) {
      window.dispatchEvent(new CustomEvent("saha-synced", { detail: [...syncedTables] }));
    }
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

export async function failedCount() {
  return (await readFailedQueueFor(await userId())).length;
}
