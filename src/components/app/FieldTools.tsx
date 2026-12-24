import { preparePdfText } from "@/lib/pdf-font";
import { drawDocumentHeading } from "@/lib/pdf-layout";
import { finishPdfTables } from "@/lib/pdf-table";
import { APP_NAME } from "@/config/app";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldCamera } from "@/components/app/FieldCamera";
import { FieldDataTools } from "@/components/app/FieldDataTools";
import { FieldMeasurements } from "@/components/app/FieldMeasurements";
import { FieldPhotoMarkup } from "@/components/app/FieldPhotoMarkup";
import { FieldPdfPreview } from "@/components/app/FieldPdfPreview";
import { FieldTagFinder } from "@/components/app/FieldTagFinder";

function download(data: string, name: string) {
  const link = document.createElement("a"); link.href = data; link.download = name; link.click();
}

function SignatureTool() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [ink, setInk] = useState(false);
  function point(event: PointerEvent<HTMLCanvasElement>) {
    const el = event.currentTarget, rect = el.getBoundingClientRect();
    return [(event.clientX - rect.left) * el.width / rect.width, (event.clientY - rect.top) * el.height / rect.height] as const;
  }
  return <details className="rounded-xl border p-3"><summary className="cursor-pointer font-medium">Müşteri imzası</summary>
    <canvas ref={canvas} width={900} height={320} aria-label="İmza alanı" className="mt-3 w-full touch-none rounded-lg border bg-white"
      onPointerDown={(event) => { const ctx = event.currentTarget.getContext("2d"); if (!ctx) return; const [x, y] = point(event); event.currentTarget.setPointerCapture(event.pointerId); ctx.beginPath(); ctx.moveTo(x, y); ctx.strokeStyle = "#111827"; ctx.lineWidth = 3; ctx.lineCap = "round"; drawing.current = true; }}
      onPointerMove={(event) => { if (!drawing.current) return; const [x, y] = point(event); const ctx = event.currentTarget.getContext("2d"); ctx?.lineTo(x, y); ctx?.stroke(); setInk(true); }}
      onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }} />
    <div className="mt-2 flex flex-wrap gap-2"><Button variant="outline" onClick={() => { canvas.current?.getContext("2d")?.clearRect(0, 0, 900, 320); setInk(false); }}>Temizle</Button>
      <Button disabled={!ink} onClick={async () => {
        if (!canvas.current) return;
        const signature = canvas.current.toDataURL("image/png");
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF();
        const pdfText = await preparePdfText(pdf);
        const y = drawDocumentHeading(pdf, { business:{name:APP_NAME}, title:"İmza",
          number:"İMZA-" + Date.now(), date:new Date().toLocaleDateString("tr-TR") }, pdfText);
        pdf.setDrawColor("#dce5eb"); pdf.roundedRect(14,y,182,72,2,2,"S");
        pdf.addImage(signature, "PNG", 15, y+4, 180, 64);
        finishPdfTables(pdf,pdfText);
        pdf.save("imza.pdf");
      }}>PDF indir</Button></div>
  </details>;
}

function ComparisonTool() {
  const [before, setBefore] = useState(""); const [after, setAfter] = useState(""); const [split, setSplit] = useState(50);
  useEffect(() => () => { if (before) URL.revokeObjectURL(before); }, [before]);
  useEffect(() => () => { if (after) URL.revokeObjectURL(after); }, [after]);
  return <details className="rounded-xl border p-3"><summary className="cursor-pointer font-medium">Öncesi ve sonrası</summary>
    <div className="mt-3 grid gap-2 sm:grid-cols-2">{[["Öncesi", setBefore], ["Sonrası", setAfter]].map(([label, setter]) => <label key={String(label)} className="text-xs">{String(label)}
      <Input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; (setter as (value: string) => void)(file ? URL.createObjectURL(file) : ""); }} /></label>)}</div>
    {before && after && <><div className="relative mt-2 overflow-hidden rounded-lg"><img src={after} alt="Sonrası" className="aspect-video w-full object-cover" />
      <img src={before} alt="Öncesi" className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} /></div>
      <input aria-label="Karşılaştırma çizgisi" type="range" min="0" max="100" value={split} onChange={(event) => setSplit(Number(event.target.value))} className="w-full" /></>}
  </details>;
}

function DurationTool() {
  const [start, setStart] = useState("08:00"); const [end, setEnd] = useState("17:00"); const [breaks, setBreaks] = useState("60");
  const minutes = (time: string) => { const [h, m] = time.split(":").map(Number); return (h ?? 0) * 60 + (m ?? 0); };
  const net = Math.max(0, (minutes(end) - minutes(start) + 1440) % 1440 - Math.max(0, Number(breaks) || 0));
  return <details className="rounded-xl border p-3"><summary className="cursor-pointer font-medium">Net vardiya süresi</summary>
    <div className="mt-3 grid grid-cols-3 gap-2">{[["Başlangıç", start, setStart, "time"], ["Bitiş", end, setEnd, "time"], ["Mola (dk)", breaks, setBreaks, "number"]].map(([label, value, setter, type]) =>
      <label key={String(label)} className="text-xs">{String(label)}<Input type={String(type)} value={String(value)} onChange={(event) => (setter as (value: string) => void)(event.target.value)} /></label>)}</div>
    <p className="mt-2 text-sm tabular-nums">Net {Math.floor(net / 60)} saat {net % 60} dakika</p>
  </details>;
}

export function FieldTools() {
  return <section className="space-y-2 rounded-2xl border bg-card p-4" aria-label="Saha araçları">
    <h2 className="font-semibold">Saha araçları</h2><DurationTool /><FieldMeasurements /><SignatureTool /><ComparisonTool /><FieldPhotoMarkup /><FieldPdfPreview /><FieldTagFinder /><FieldCamera /><FieldDataTools />
  </section>;
}
