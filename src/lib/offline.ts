import { del, get, set } from "idb-keyval";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { sanitizePayload } from "@/lib/security/wafGuard";
import { decryptUserCache, encryptUserCache } from "@/lib/security/cryptoVault";
import { userCacheKey } from "@/lib/security/appGuard";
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
async function userId() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Oturum gerekli");
  return data.session.user.id;
}
async function saveCache<T>(user: string, cacheKey: string, localKey: string, value: T) {
  const encrypted = await encryptUserCache(user, sanitizePayload(value));
  await set(cacheKey, encrypted);
  try { localStorage.setItem(localKey, JSON.stringify(encrypted)); } catch { /* The IndexedDB copy remains available. */ }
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
  read: () => Promise<T>,
  onRefresh?: (data: T, snapshot: T) => void,
): Promise<T> {
  const uid = await userId();
  const cache = "cache:" + uid + ":" + key;
  const revisionKey = `cache-write:${uid}:${key}`;
  const localKey = userCacheKey(uid, `read_${key}`);
  const legacyLocalKey = `saha.read.v1:${uid}:${key}`;
  let localSaved: T | undefined;
  try {
    const raw = localStorage.getItem(localKey) ?? localStorage.getItem(legacyLocalKey);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      localSaved = await decryptUserCache<T>(uid, parsed);
      if (localSaved !== undefined) {
        await saveCache(uid, cache, localKey, localSaved);
        try { localStorage.removeItem(legacyLocalKey); } catch { /* Legacy copies are optional. */ }
      }
    }
  } catch { /* Ignore unavailable or invalid local cache. */ }
  if (localSaved !== undefined) {
    if (typeof navigator === "undefined" || navigator.onLine) {
      void (async () => {
        const revision = await get<string>(revisionKey);
        const data = await read();
        if ((await get<string>(revisionKey)) !== revision) return;
        await saveCache(uid, cache, localKey, data);
        onRefresh?.(data, localSaved as T);
      })().catch(() => { /* Keep the last known data visible when a background refresh fails. */ });
    }
    return localSaved;
  }
  const rawSaved = await get<unknown>(cache);
  const saved = await decryptUserCache<T>(uid, rawSaved);
  if (saved !== undefined && !(rawSaved && typeof rawSaved === "object" && (rawSaved as { __sahaVault?: number }).__sahaVault === 1)) await saveCache(uid, cache, localKey, saved);
  const online = typeof navigator === "undefined" || navigator.onLine;
  const warm = localSaved ?? saved;
  if (warm !== undefined) {
    if (online) {
      const revision = await get<string>(revisionKey);
      void read().then(async (data) => {
        if ((await get<string>(revisionKey)) !== revision) return;
        await saveCache(uid, cache, localKey, data);
        onRefresh?.(data, warm);
      }).catch(() => {
        // Keep the last known data visible when a background refresh fails.
      });
    }
    return warm;
  }
  try {
    if (!online) throw new Error("offline");
    const data = await read();
    await saveCache(uid, cache, localKey, data);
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
  const localKey = userCacheKey(user, `read_${key}`);
  const rows = await decryptUserCache<Record<string, unknown>[]>(user, await get<unknown>(cache));
  if (!rows) return;
  const existing = rows.find((row) => row["id"] === item.row["id"]);
  const next = item.action === "delete"
    ? rows.filter((row) => row["id"] !== item.row["id"])
    : [{ ...existing, ...item.row, created_at: existing?.["created_at"] ?? new Date().toISOString() }, ...rows.filter((row) => row["id"] !== item.row["id"])]
  await saveCache(user, cache, localKey, next);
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
    window.dispatchEvent(new Event("saha-synced"));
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
