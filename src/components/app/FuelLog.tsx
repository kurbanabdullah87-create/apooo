import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todayISO, formatTL } from "@/lib/finance";
import type { Payload } from "@/lib/work";

type Entry = { date: string; liters: number; reading: number; unit: "km" | "saat"; cost: number };
function read(payload: Payload): Entry[] {
  try {
    const value: unknown = JSON.parse(String(payload.fuel_log_json ?? "[]"));
    return Array.isArray(value) ? value.filter((e): e is Entry => !!e && typeof e.date === "string" && Number.isFinite(e.liters) && Number.isFinite(e.reading) && (e.unit === "km" || e.unit === "saat")) : [];
  } catch { return []; }
}
export function FuelLog({ payload, save }: { payload: Payload; save: (next: Payload) => Promise<unknown> }) {
  const entries = read(payload);
  const [date, setDate] = useState(todayISO()); const [liters, setLiters] = useState("");
  const [reading, setReading] = useState(""); const [cost, setCost] = useState("");
  const [unit, setUnit] = useState<"km" | "saat">("km"); const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function add() {
    const amount = Number(liters), meter = Number(reading), total = Number(cost);
    if (!date || !liters || !reading || amount <= 0 || meter < 0 || total < 0 || ![amount, meter, total].every(Number.isFinite)) return;
    const previous = entries.filter((e) => e.unit === unit && e.date <= date).at(-1);
    if (previous && meter < previous.reading) { setMessage("Sayaç önceki değerden küçük olamaz."); return; }
    setBusy(true);
    try {
      await save({ ...payload, fuel_log_json: JSON.stringify([...entries, { date, liters: amount, reading: meter, unit, cost: total }].sort((a, b) => a.date.localeCompare(b.date))) });
      setLiters(""); setReading(""); setCost(""); setMessage("Yakıt kaydı eklendi.");
    } catch { setMessage("Yakıt kaydedilemedi."); }
    finally { setBusy(false); }
  }
  return <details className="rounded-xl border p-3"><summary className="cursor-pointer font-medium">Yakıt ve verimlilik günlüğü</summary>
    <div className="mt-3 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">Tarih<Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="text-xs">Sayaç birimi<select value={unit} onChange={(e) => setUnit(e.target.value as "km" | "saat")} className="h-10 w-full rounded-lg border bg-background px-2"><option>km</option><option>saat</option></select></label>
        {[[ "Litre", liters, setLiters ], [ "Sayaç", reading, setReading ], [ "Toplam TL", cost, setCost ]].map(([label, value, setter]) =>
          <label key={String(label)} className="text-xs">{String(label)}<Input type="number" min="0" step="any" value={String(value)} onChange={(e) => (setter as (v: string) => void)(e.target.value)} /></label>)}
      </div>
      <Button disabled={busy || !liters || !reading} onClick={() => void add()}>Yakıt ekle</Button>
      <ul className="space-y-1 text-xs">{entries.map((entry, i) => {
        const prior = entries.slice(0, i).filter((e) => e.unit === entry.unit).at(-1);
        const delta = prior ? entry.reading - prior.reading : 0;
        const rate = delta > 0 ? entry.liters / delta * (entry.unit === "km" ? 100 : 1) : null;
        return <li key={i}>{entry.date} · {entry.liters} L · {entry.reading} {entry.unit} · {formatTL(entry.cost)}
          {rate !== null && " · " + rate.toFixed(2) + (entry.unit === "km" ? " L/100 km" : " L/saat")}</li>;
      })}</ul>
      {message && <p role="status" className="text-xs">{message}</p>}
    </div>
  </details>;
}
