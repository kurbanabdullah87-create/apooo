import { get, set } from "idb-keyval";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Pending = {
  id: string;
  user: string;
  table: string;
  action: "insert" | "update" | "delete";
  row: Record<string, unknown>;
};
let flushing = false;
let queueChain: Promise<unknown> = Promise.resolve();
async function userId() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Oturum gerekli");
  return data.session.user.id;
}
export async function cachedRead<T>(
  key: string,
  read: () => Promise<T>,
  onRefresh?: (data: T, snapshot: T) => void,
): Promise<T> {
  const uid = await userId();
  const cache = "cache:" + uid + ":" + key;
  const revisionKey = `cache-write:${uid}:${key}`;
  const localKey = `saha.read.v1:${uid}:${key}`;
  let localSaved: T | undefined;
  try { const raw = localStorage.getItem(localKey); if (raw) localSaved = JSON.parse(raw) as T; } catch { /* Ignore unavailable or invalid local cache. */ }
  if (localSaved !== undefined) {
    if (typeof navigator === "undefined" || navigator.onLine) {
      void (async () => {
        const revision = await get<string>(revisionKey);
        const data = await read();
        if ((await get<string>(revisionKey)) !== revision) return;
        await set(cache, data);
        try { localStorage.setItem(localKey, JSON.stringify(data)); } catch { /* IndexedDB remains the durable cache. */ }
        onRefresh?.(data, localSaved as T);
      })().catch(() => { /* Keep the last known data visible when a background refresh fails. */ });
    }
    return localSaved;
  }
  const saved = await get<T>(cache);
  const online = typeof navigator === "undefined" || navigator.onLine;
  const warm = localSaved ?? saved;
  if (warm !== undefined) {
    if (online) {
      const revision = await get<string>(revisionKey);
      void read().then(async (data) => {
        if ((await get<string>(revisionKey)) !== revision) return;
        await set(cache, data);
        try { localStorage.setItem(localKey, JSON.stringify(data)); } catch { /* IndexedDB remains the durable cache. */ }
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
    await set(cache, data);
    try { localStorage.setItem(localKey, JSON.stringify(data)); } catch { /* IndexedDB remains the durable cache. */ }
    return data;
  } catch (e) {
    if (online) throw e;
    return [] as unknown as T;
  }
}
async function execute(p: Pending) {
  const db = supabase.from(p.table as "work_records");
  const r =
    p.action === "delete"
      ? await db.delete().eq("id", String(p.row["id"]))
      : p.action === "update"
        ? await db
            .update(p.row as never)
            .eq("id", String(p.row["id"]))
            .select("id")
        : await db.upsert(p.row as never, { onConflict: "id" }).select("id");
  if (r.error) throw new Error(r.error.message);
  if (p.action !== "delete" && !r.data?.length)
    throw new Error("Kayıt güncellenemedi; erişiminizi kontrol edin.");
}
async function updateCachedRows(user: string, item: Pending) {
  const profileId = String(item.row["profile_id"] ?? "");
  const suffix = profileId ? (item.table === "work_records" ? ":" : ":profile:") + profileId : "";
  const key = item.table === "work_records" ? `work:${String(item.row["kind"])}${suffix}` : item.table + suffix;
  const cache = `cache:${user}:${key}`;
  await set(`cache-write:${user}:${key}`, crypto.randomUUID());
  const rows = await get<Record<string, unknown>[]>(cache);
  if (!rows) return;
  const existing = rows.find((row) => row["id"] === item.row["id"]);
  const next = item.action === "delete"
    ? rows.filter((row) => row["id"] !== item.row["id"])
    : [{ ...existing, ...item.row, created_at: existing?.["created_at"] ?? new Date().toISOString() }, ...rows.filter((row) => row["id"] !== item.row["id"])]
  await set(cache, next);
}
export async function persistWrite(
  table: string,
  action: Pending["action"],
  row: Record<string, unknown>,
) {
  const user = await userId();
  const item: Pending = {
    id: crypto.randomUUID(),
    user,
    table,
    action,
    row: { ...row, id: row["id"] ?? crypto.randomUUID() },
  };
  if (navigator.onLine) {
    try {
      await execute(item);
      await updateCachedRows(user, item);
      return;
    } catch (e) {
      if (navigator.onLine) throw e;
    }
  }
  const result = queueChain.then(async () => {
    const all = (await get<Pending[]>("saha-queue")) ?? [];
    await set("saha-queue", [...all, item]);
    await updateCachedRows(user, item);
    window.dispatchEvent(new Event("saha-queue"));
    toast("Çevrimdışı kaydedildi; bağlantı gelince gönderilecek.");
  });
  queueChain = result.catch(() => {});
  await result;
}
export async function flushQueue() {
  if (flushing || !navigator.onLine) return;
  flushing = true;
  try {
    const user = await userId();
    await queueChain;
    const pending = (await get<Pending[]>("saha-queue")) ?? [];
    for (const item of pending.filter((p) => p.user === user)) {
      await execute(item);
      const change = queueChain.then(async () => {
        const current = (await get<Pending[]>("saha-queue")) ?? [];
        await set(
          "saha-queue",
          current.filter((p) => p.id !== item.id),
        );
      });
      queueChain = change.catch(() => {});
      await change;
    }
    window.dispatchEvent(new Event("saha-synced"));
  } catch (e) {
    toast.error("Bekleyen kayıtlar gönderilemedi; kayıtlar cihazda korunuyor.");
  } finally {
    flushing = false;
  }
}
export async function pendingCount() {
  const user = await userId();
  return ((await get<Pending[]>("saha-queue")) ?? []).filter((p) => p.user === user).length;
}
