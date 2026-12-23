import { Capacitor } from "@capacitor/core";
import { summary } from "@/core/native";
import { toast } from "sonner";
import { useState } from "react";
import { get, set } from "idb-keyval";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { calendarEvent, parseDelimited } from "@/lib/field-import";
import { getPosition, type Coords } from "@/lib/geo";
import { useRecords, useSaveRecord } from "@/lib/work";
import { useMe } from "@/hooks/use-me";

function ImportJobs() {
  const [rows, setRows] = useState<string[][]>([]);
  const [title, setTitle] = useState(0); const [date, setDate] = useState(-1); const [price, setPrice] = useState(-1);
  const [notice, setNotice] = useState(""); const [busy, setBusy] = useState(false);
  const save = useSaveRecord("job");
  async function load(file?: File) {
    if (!file) return;
    if (file.size > 2_000_000) { setNotice("Dosya 2 MB sınırını aşıyor."); return; }
    try { const parsed = parseDelimited(await file.text()); setRows(parsed.slice(0, 501)); setTitle(0); setDate(-1); setPrice(-1); setNotice(parsed.length > 501 ? "İlk 500 satır gösteriliyor." : ""); }
    catch { setNotice("CSV okunamadı."); setRows([]); }
  }
  async function importRows() {
    setBusy(true); let done = 0;
    for (const row of rows.slice(1)) {
      const name = row[title]?.trim(); if (!name) continue;
      const day = date >= 0 ? row[date] : undefined;
      const amount = price >= 0 ? Number((row[price] ?? "").replace(",", ".")) : 0;
      try { await save.mutateAsync({ payload: { title: name, status: "Bekliyor", ...(day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? { date: day } : {}), ...(Number.isFinite(amount) && amount > 0 ? { price: amount } : {}) } }); done++; }
      catch { break; }
    }
    setBusy(false); setRows([]); setNotice(`${done} kayıt oluşturuldu. Kalan satırları tekrar yüklemeden önce kontrol edin.`);
  }
  return <details className="rounded-xl border p-3"><summary className="cursor-pointer font-medium">CSV iş içe aktar</summary>
    <div className="mt-3 space-y-2"><Input type="file" accept=".csv,text/csv" onChange={(event) => void load(event.target.files?.[0])} />
      {rows.length > 1 && <><div className="grid gap-2 sm:grid-cols-3">{[["İş adı", title, setTitle], ["Tarih", date, setDate], ["Fiyat", price, setPrice]].map(([label, value, setter]) =>
        <label key={String(label)} className="text-xs">{String(label)}<select className="mt-1 h-10 w-full rounded-lg border bg-background px-2" value={Number(value)} onChange={(event) => (setter as (n: number) => void)(Number(event.target.value))}>
          <option value={-1}>Eşleştirme yok</option>{rows[0]?.map((header, i) => <option key={i} value={i}>{header || `Sütun ${i + 1}`}</option>)}</select></label>)}</div>
        <ul className="text-xs">{rows.slice(1, 6).map((row, i) => <li key={i}>{row[title] || "Boş iş adı"}</li>)}</ul>
        <Button disabled={busy || title < 0} onClick={() => void importRows()}>{busy ? "Aktarılıyor…" : `${rows.length - 1} satırı aktar`}</Button></>}
      {notice && <p role="status" className="text-xs">{notice}</p>}
    </div></details>;
}

function CalendarExport() {
  const jobs = useRecords("job");
  function exportCalendar() {
    const events = (jobs.data ?? []).flatMap((job) => {
      const event = calendarEvent(String(job.payload.title ?? "İş"), String(job.payload.date ?? ""), job.id);
      return event ? [event] : [];
    });
    const blob = new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Yevmiye//Takvim//TR", ...events, "END:VCALENDAR"].join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "saha-takvim.ics"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <><Button variant="outline" disabled={jobs.isLoading || jobs.isError} onClick={exportCalendar}>İşleri .ics takvimine aktar</Button>
  {Capacitor.getPlatform()==="android"&&<details><summary>Android takvimine ekle</summary>{jobs.data?.filter(j=>j.payload.date&&!j.payload.archived).map(j=><Button key={j.id} variant="ghost" onClick={()=>{
    const start=Date.parse(j.payload.date+"T"+(j.payload.time||"09:00"))
    if(!Number.isFinite(start)){toast.error("İş tarihini kontrol edin");return}
    void summary.calendar({title:String(j.payload.title),start,end:start+(Number(j.payload.planned_hours)||1)*3600000}).catch(()=>toast.error("Takvim açılamadı"))
  }}>{j.payload.date} · {j.payload.title}</Button>)}</details>}</>;
}

function LocationPins() {
  const me = useMe(); const key = me.data?.id ? `field-pins:${me.data.id}` : "";
  const [pins, setPins] = useState<(Coords & { name: string })[]>([]); const [name, setName] = useState(""); const [notice, setNotice] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  async function load() { if (!key) return; try { setPins(await get<typeof pins>(key) ?? []); setLoadedKey(key); } catch { setNotice("Yerel arşiv açılamadı."); } }
  async function add() {
    if (!key || loadedKey !== key || !name.trim()) return;
    try { const coords = await getPosition(); const next = [...pins, { ...coords, name: name.trim() }]; await set(key, next); setPins(next); setName(""); setNotice("Konum kaydedildi."); }
    catch { setNotice("Konum kaydedilemedi."); }
  }
  return <details className="rounded-xl border p-3" onToggle={(event) => { if (event.currentTarget.open && loadedKey !== key) void load(); }}>
    <summary className="cursor-pointer font-medium">Yerel GPS pinleri</summary><div className="mt-3 space-y-2">
      <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Konum adı" />
      <Button disabled={!name.trim() || loadedKey !== key || !key} onClick={() => void add()}>Konumu kaydet</Button>
      <ul className="text-xs">{pins.map((pin, i) => <li key={i}>{pin.name} · {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}</li>)}</ul>
      {notice && <p role="status" className="text-xs">{notice}</p>}</div>
  </details>;
}

export function FieldDataTools() {
  return <div className="space-y-2"><ImportJobs /><LocationPins /><CalendarExport /></div>;
}
