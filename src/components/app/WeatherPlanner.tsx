import { get, set } from "idb-keyval";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { coordsOf, getPosition } from "@/lib/geo";
import { fetchWeather, type WeatherData } from "@/lib/weather";
import type { WorkRecord } from "@/lib/work";

export function WeatherPlanner({ jobs, reschedule }: { jobs: WorkRecord[]; reschedule: (id: string, date: string) => Promise<void> }) {
  const [id, setId] = useState(""); const [busy, setBusy] = useState(false);
  const [days, setDays] = useState<WeatherData["daily"]>([]);
  const [suggestion, setSuggestion] = useState(""); const [message, setMessage] = useState("");
  async function check() {
    const job = jobs.find((row) => row.id === id);
    if (!job) return;
    setBusy(true); setSuggestion(""); setMessage("");
    try {
      const point = coordsOf(job.payload) ?? await getPosition();
      const key = "field-weather:" + point.lat.toFixed(2) + ":" + point.lng.toFixed(2);
      const cached = await get<{ at: number; data: WeatherData }>(key).catch(() => undefined);
      let weather: WeatherData;
      if (cached && (Date.now() - cached.at < 3600000 || !navigator.onLine)) {
        weather = cached.data;
        if (!navigator.onLine) setMessage("Çevrimdışı önbellek kullanılıyor.");
      } else {
        weather = await fetchWeather(point.lat, point.lng, "İş konumu");
        await set(key, { at: Date.now(), data: weather }).catch(() => {});
      }
      setDays(weather.daily.slice(0, 5));
      const day = String(job.payload.date ?? "");
      const current = weather.daily.find((d) => d.date === day);
      if (!current) { setMessage("İş tarihi tahmin aralığı dışında."); return; }
      const bad = (d: typeof current) => d.rain >= 5 || d.code >= 71;
      if (!bad(current)) { setMessage("Seçili gün için belirgin yağış uyarısı yok."); return; }
      const next = weather.daily.find((d) => d.date > day && d.rain < 3 && d.code < 71);
      setMessage("Planlanan gün: " + current.desc + " · " + current.rain + " mm yağış.");
      if (next) setSuggestion(next.date); else setMessage("Tahmin aralığında uygun gün bulunamadı.");
    } catch { setMessage("Hava tahmini alınamadı."); }
    finally { setBusy(false); }
  }
  return <details className="rounded-xl border bg-card p-3"><summary className="cursor-pointer font-medium">Havaya göre iş planı</summary>
    <div className="mt-3 space-y-2 text-sm">
      <p className="text-xs text-muted-foreground">Kontrol sırasında iş konumu Open-Meteo hizmetine gönderilir. Konum yoksa cihaz konumu istenir.</p>
      <select value={id} onChange={(e) => { setId(e.target.value); setSuggestion(""); setDays([]); setMessage(""); }} className="h-10 w-full rounded-lg border bg-background px-2">
        <option value="">İş seçin</option>{jobs.map((job) => <option key={job.id} value={job.id}>{String(job.payload.title ?? "İş")} · {String(job.payload.date ?? "")}</option>)}
      </select>
      <Button variant="outline" disabled={!id || busy} onClick={() => void check()}>Tahmini kontrol et</Button>
      {days.length > 0 && <div className="flex gap-2 overflow-x-auto pb-1">{days.map((day) => <div key={day.date} className="min-w-24 rounded-lg border p-2 text-xs">
        <p className="font-medium">{day.dayName}</p><p>{day.minTemp}° / {day.maxTemp}°</p><p>{day.rain} mm</p>
      </div>)}</div>}
      {message && <p role="status" className="text-xs">{message}</p>}
      {suggestion && <Button disabled={busy} onClick={() => { setBusy(true); void reschedule(id, suggestion).then(() => { setMessage("Tarih güncellendi."); setSuggestion(""); }).catch(() => setMessage("Tarih güncellenemedi.")).finally(() => setBusy(false)); }}>{suggestion} tarihine taşı</Button>}
    </div>
  </details>;
}
