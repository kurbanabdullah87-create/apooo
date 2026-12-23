import { useEffect, useState } from "react";
import { set } from "idb-keyval";
import { Button } from "@/components/ui/button";
import { flushQueue, pendingCount } from "@/lib/offline";
import { todayISO } from "@/lib/finance";
import { useMe } from "@/hooks/use-me";
import type { WorkRecord } from "@/lib/work";

export function LocalDataStatus() {
  const [info, setInfo] = useState<{ pending: number; used: number; quota: number; latency: number } | null>(null);
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  async function refresh() {
    try {
      const start = performance.now();
      const pending = await pendingCount();
      const estimate = await navigator.storage?.estimate();
      setInfo({ pending, used: estimate?.usage ?? 0, quota: estimate?.quota ?? 0, latency: Math.round(performance.now() - start) });
    } catch { setMessage("Yerel durum okunamadı."); }
  }
  useEffect(() => {
    void refresh();
    const update = () => void refresh();
    window.addEventListener("saha-queue", update); window.addEventListener("saha-synced", update);
    return () => { window.removeEventListener("saha-queue", update); window.removeEventListener("saha-synced", update); };
  }, []);
  async function sync() {
    setBusy(true);
    try { await flushQueue(); await refresh(); setMessage("Eşitleme kontrolü tamamlandı."); }
    catch { setMessage("Eşitleme tamamlanamadı."); }
    finally { setBusy(false); }
  }
  return <details className="rounded-xl border bg-card p-3"><summary className="cursor-pointer font-medium">Yerel veri ve eşitleme durumu</summary>
    <div className="mt-3 space-y-2 text-xs">
      {info && <><p>Bekleyen işlem · {info.pending}</p><p>Depolama · {(info.used / 1024 / 1024).toFixed(1)} / {(info.quota / 1024 / 1024).toFixed(0)} MB</p><p>Kontrol süresi · {info.latency} ms</p></>}
      <div className="flex gap-2"><Button variant="outline" onClick={() => void refresh()}>Yenile</Button>
        <Button disabled={busy || typeof navigator === "undefined" || !navigator.onLine || !info?.pending} onClick={() => void sync()}>Eşitle</Button></div>
      {message && <p role="status">{message}</p>}
    </div>
  </details>;
}

export function DailyClose({ jobs }: { jobs: WorkRecord[] }) {
  const me = useMe(); const [pending, setPending] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState(false); const [message, setMessage] = useState("");
  const today = jobs.filter((job) => job.payload.date === todayISO() && !job.payload.archived);
  const done = today.filter((job) => job.payload.status === "Tamamlandı");
  const open = today.filter((job) => !["Tamamlandı", "İptal"].includes(String(job.payload.status)));
  async function inspect() {
    setConfirmed(false);
    try { setPending(await pendingCount()); } catch { setMessage("Eşitleme durumu okunamadı."); }
  }
  async function close() {
    if (!me.data?.id || !confirmed || pending === null || pending > 0) return;
    try {
      if (await pendingCount()) { setPending(await pendingCount()); setMessage("Önce bekleyen işlemleri eşitleyin."); return; }
      await set("daily-close:" + me.data.id + ":" + todayISO(), { date: todayISO(), completed: done.map((j) => j.id), open: open.map((j) => j.id), at: new Date().toISOString() });
      setMessage("Gün özeti bu cihaza kaydedildi."); setConfirmed(false);
    } catch { setMessage("Gün özeti kaydedilemedi."); }
  }
  return <details className="rounded-xl border bg-card p-3" onToggle={(e) => { if (e.currentTarget.open) void inspect(); }}>
    <summary className="cursor-pointer font-medium">Gün sonu kapanışı</summary>
    <div className="mt-3 space-y-2 text-sm"><p>Tamamlanan {done.length} · Açık {open.length} · Bekleyen eşitleme {pending ?? "—"}</p>
      <ul className="text-xs">{open.map((j) => <li key={j.id}>{String(j.payload.title ?? "İş")} · {String(j.payload.status ?? "Bekliyor")}</li>)}</ul>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />Özeti kontrol ettim</label>
      <Button variant="outline" onClick={() => void inspect()}>Durumu yenile</Button>
      <Button disabled={!confirmed || pending !== 0} onClick={() => void close()}>Gün özetini kaydet</Button>
      {message && <p role="status" className="text-xs">{message}</p>}
    </div>
  </details>;
}
