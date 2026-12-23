import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Point = { x: number; y: number };
type Mark = { start: Point; end: Point; text: string };

export function FieldPhotoMarkup() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement | null>(null);
  const start = useRef<Point | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]); const [text, setText] = useState("");
  const [ready, setReady] = useState(false); const [preview, setPreview] = useState<Mark | null>(null);
  useEffect(() => {
    const surface = canvas.current, source = image.current;
    if (!surface || !source || !ready) return;
    const ctx = surface.getContext("2d"); if (!ctx) return;
    ctx.drawImage(source, 0, 0, surface.width, surface.height);
    for (const mark of [...marks, ...(preview ? [preview] : [])]) {
      ctx.strokeStyle = "#ff513c"; ctx.fillStyle = "#ff513c"; ctx.lineWidth = Math.max(2, surface.width / 300);
      ctx.beginPath(); ctx.moveTo(mark.start.x, mark.start.y); ctx.lineTo(mark.end.x, mark.end.y); ctx.stroke();
      const angle = Math.atan2(mark.end.y - mark.start.y, mark.end.x - mark.start.x), size = surface.width / 40;
      ctx.beginPath(); ctx.moveTo(mark.end.x, mark.end.y);
      ctx.lineTo(mark.end.x - size * Math.cos(angle - .5), mark.end.y - size * Math.sin(angle - .5));
      ctx.lineTo(mark.end.x - size * Math.cos(angle + .5), mark.end.y - size * Math.sin(angle + .5)); ctx.closePath(); ctx.fill();
      if (mark.text) { ctx.font = `${Math.max(14, surface.width / 35)}px sans-serif`; ctx.fillText(mark.text, mark.start.x, mark.start.y); }
    }
  }, [marks, preview, ready]);
  function point(event: PointerEvent<HTMLCanvasElement>) {
    const el = event.currentTarget, rect = el.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * el.width / rect.width, y: (event.clientY - rect.top) * el.height / rect.height };
  }
  function load(file?: File) {
    if (!file) return;
    const url = URL.createObjectURL(file); const next = new Image();
    next.onload = () => {
      URL.revokeObjectURL(url); const surface = canvas.current; if (!surface) return;
      const scale = Math.min(1, 1600 / Math.max(next.width, next.height));
      surface.width = Math.round(next.width * scale); surface.height = Math.round(next.height * scale);
      image.current = next; setMarks([]); setPreview(null); setReady(true);
    };
    next.onerror = () => URL.revokeObjectURL(url); next.src = url;
  }
  return <details className="rounded-xl border p-3"><summary className="cursor-pointer font-medium">Fotoğraf işaretleme</summary>
    <div className="mt-3 space-y-2"><Input type="file" accept="image/*" onChange={(event) => load(event.target.files?.[0])} />
      <Input value={text} onChange={(event) => setText(event.target.value)} placeholder="İşaret metni (isteğe bağlı)" maxLength={80} />
      <canvas ref={canvas} className={`w-full touch-none rounded-lg border ${ready ? "" : "hidden"}`} aria-label="Fotoğraf işaretleme alanı"
        onPointerDown={(event) => { start.current = point(event); event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={(event) => { if (start.current) setPreview({ start: start.current, end: point(event), text }); }}
        onPointerUp={(event) => { const from = start.current; if (from) { const to = point(event); setMarks((old) => [...old, { start: from, end: to, text }]); start.current = null; setPreview(null); } }}
        onPointerCancel={() => { start.current = null; setPreview(null); }} />
      {ready && <div className="flex gap-2"><Button variant="outline" onClick={() => setMarks((old) => old.slice(0, -1))}>Geri al</Button>
        <Button variant="outline" onClick={() => { if (!canvas.current) return; const link = document.createElement("a"); link.href = canvas.current.toDataURL("image/png"); link.download = "isaretli-fotograf.png"; link.click(); }}>Fotoğrafı indir</Button></div>}
    </div>
  </details>;
}
