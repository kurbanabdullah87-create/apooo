import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function FieldMeasurements() {
  const [length, setLength] = useState("5"); const [width, setWidth] = useState("3"); const [rise, setRise] = useState("1");
  const [angle, setAngle] = useState<{ beta: number; gamma: number } | null>(null);
  const [zero, setZero] = useState({ beta: 0, gamma: 0 }); const [listening, setListening] = useState(false); const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!listening) return;
    const update = (event: DeviceOrientationEvent) => { if (event.beta !== null && event.gamma !== null) setAngle({ beta: event.beta, gamma: event.gamma }); };
    window.addEventListener("deviceorientation", update);
    return () => window.removeEventListener("deviceorientation", update);
  }, [listening]);
  async function start() {
    const orientation = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
    if (!orientation) { setNotice("Cihaz eğim sensörü desteklenmiyor."); return; }
    try {
      if (orientation.requestPermission && await orientation.requestPermission() !== "granted") { setNotice("Sensör izni verilmedi."); return; }
      setListening(true); setNotice("Sensör verisi bekleniyor.");
    } catch { setNotice("Sensör açılamadı."); }
  }
  const l = Number(length), w = Number(width), h = Number(rise);
  const valid = [l, w, h].every((n) => Number.isFinite(n) && n >= 0);
  return <details className="rounded-xl border p-3"><summary className="cursor-pointer font-medium">Alan, eğim ve su terazisi</summary>
    <div className="mt-3 space-y-3"><div className="grid grid-cols-3 gap-2">{[["Uzunluk (m)", length, setLength], ["Genişlik (m)", width, setWidth], ["Yükselti (m)", rise, setRise]].map(([label, value, setter]) =>
      <label key={String(label)} className="text-xs">{String(label)}<Input type="number" min="0" step="any" value={String(value)} onChange={(event) => (setter as (v: string) => void)(event.target.value)} /></label>)}</div>
      {valid && <p className="text-sm tabular-nums">Alan {(l * w).toFixed(2)} m² · Eğim {l > 0 ? (h / l * 100).toFixed(1) : "—"}%</p>}
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => listening ? setListening(false) : void start()}>{listening ? "Sensörü kapat" : "Su terazisini aç"}</Button>
        {listening && angle && <Button variant="outline" onClick={() => setZero(angle)}>Sıfırla</Button>}</div>
      {listening && angle && <p className="text-sm tabular-nums">Boyuna {(angle.beta - zero.beta).toFixed(1)}° · Enine {(angle.gamma - zero.gamma).toFixed(1)}°</p>}
      {notice && !angle && <p role="status" className="text-xs">{notice}</p>}
    </div>
  </details>;
}
