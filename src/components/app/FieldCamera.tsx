import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { getPosition, type Coords } from "@/lib/geo";
import { confirmPermissionPrimer } from "@/components/app/PermissionPrimer";

type CameraCapabilities = MediaTrackCapabilities & { torch?: boolean; zoom?: { min: number; max: number; step: number } };

export function FieldCamera() {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [caps, setCaps] = useState<CameraCapabilities>({});
  const [zoom, setZoom] = useState(1);
  const [torch, setTorch] = useState(false);
  const [notice, setNotice] = useState("");
  function stop() { stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; setActive(false); setTorch(false); }
  useEffect(() => () => { stream.current?.getTracks().forEach((track) => track.stop()); }, []);
  useEffect(() => { if (active && video.current) video.current.srcObject = stream.current; }, [active]);
  async function start() {
    if (!confirmPermissionPrimer("camera")) return;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      stream.current = media;
      const capabilities = media.getVideoTracks()[0]?.getCapabilities() as CameraCapabilities | undefined;
      setCaps(capabilities ?? {}); setZoom(capabilities?.zoom?.min ?? 1); setActive(true); setNotice("");
    } catch { setNotice("Kamera açılamadı. Cihaz izinlerini kontrol edin."); }
  }
  async function constraint(key: "torch" | "zoom", value: boolean | number) {
    const track = stream.current?.getVideoTracks()[0];
    if (!track) return;
    try { await track.applyConstraints({ advanced: [{ [key]: value } as MediaTrackConstraintSet] }); if (key === "torch") setTorch(Boolean(value)); else setZoom(Number(value)); }
    catch { setNotice("Bu kamera ayarı uygulanamadı."); }
  }
  function capture() {
    const source = video.current;
    if (!source?.videoWidth) return;
    const canvas = document.createElement("canvas"); canvas.width = source.videoWidth; canvas.height = source.videoHeight;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    ctx.drawImage(source, 0, 0);
    const stamp = `${new Date().toLocaleString("tr-TR")}${coords ? ` · ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : ""}`;
    const size = Math.max(14, Math.round(canvas.width / 45));
    ctx.font = `${size}px sans-serif`; ctx.fillStyle = "rgba(0,0,0,.65)"; ctx.fillRect(0, canvas.height - size * 2, canvas.width, size * 2);
    ctx.fillStyle = "white"; ctx.fillText(stamp, size / 2, canvas.height - size / 2);
    const link = document.createElement("a"); link.href = canvas.toDataURL("image/jpeg", .9); link.download = `saha-${Date.now()}.jpg`; link.click();
  }
  return <details className="rounded-xl border p-3" onToggle={(event) => { if (!event.currentTarget.open && active) stop(); }}>
    <summary className="cursor-pointer font-medium">Saha kamerası ve büyüteç</summary>
    <div className="mt-3 space-y-2">
      {active && <div className="relative overflow-hidden rounded-xl">
        <video ref={video} autoPlay playsInline muted className="w-full bg-black" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-[12%]">
          {["left-0 top-0 border-l-2 border-t-2", "right-0 top-0 border-r-2 border-t-2", "bottom-0 left-0 border-b-2 border-l-2", "bottom-0 right-0 border-b-2 border-r-2"].map((corner) => <span key={corner} className={`absolute size-6 border-white ${corner}`} />)}
        </div>
      </div>}
      <div className="flex flex-wrap gap-2"><Button onClick={() => active ? stop() : void start()}>{active ? "Kamerayı kapat" : "Kamerayı aç"}</Button>
        <Button variant="outline" onClick={() => { void getPosition().then(setCoords).catch(() => setNotice("Konum alınamadı.")); }}>{coords ? "Konum eklendi" : "Konum ekle"}</Button>
        {active && <Button variant="outline" onClick={capture}>Damgalı fotoğraf indir</Button>}
        {active && caps.torch && <Button variant="outline" onClick={() => void constraint("torch", !torch)}>{torch ? "Feneri kapat" : "Feneri aç"}</Button>}</div>
      {active && caps.zoom && <label className="text-xs">Yakınlaştırma <input type="range" min={caps.zoom.min} max={caps.zoom.max} step={caps.zoom.step} value={zoom} onChange={(event) => void constraint("zoom", Number(event.target.value))} /></label>}
      {notice && <p role="status" className="text-xs">{notice}</p>}
    </div>
  </details>;
}
