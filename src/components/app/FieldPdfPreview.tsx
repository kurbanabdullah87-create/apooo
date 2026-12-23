import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

type Pdf = Awaited<ReturnType<typeof import("pdfjs-dist")["getDocument"]>["promise"]>;

export function FieldPdfPreview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pdf, setPdf] = useState<Pdf | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!file) return;
    let active = true;
    let close: (() => void) | undefined;
    setPdf(null); setPage(1); setError("");
    void (async () => {
      const lib = await import("pdfjs-dist");
      lib.GlobalWorkerOptions.workerSrc = workerUrl;
      const data = await file.arrayBuffer();
      if (!active) return;
      const task = lib.getDocument({ data });
      close = () => { void task.destroy(); };
      const doc = await task.promise;
      if (active) setPdf(doc);
    })().catch(() => { if (active) setError("PDF açılamadı."); });
    return () => { active = false; close?.(); };
  }, [file]);
  useEffect(() => {
    if (!pdf || !canvas.current) return;
    let active = true;
    let cancel: (() => void) | undefined;
    void pdf.getPage(page).then((sheet) => {
      if (!active || !canvas.current) return;
      const surface = canvas.current;
      const viewport = sheet.getViewport({ scale: 1.25 });
      surface.width = viewport.width; surface.height = viewport.height;
      const context = surface.getContext("2d");
      if (!context) return;
      const task = sheet.render({ canvas: surface, canvasContext: context, viewport });
      cancel = () => task.cancel();
      return task.promise;
    }).catch(() => { if (active) setError("Sayfa gösterilemedi."); });
    return () => { active = false; cancel?.(); };
  }, [pdf, page]);
  function print() {
    if (!file) return;
    const url = URL.createObjectURL(file), frame = document.createElement("iframe");
    frame.style.display = "none"; frame.src = url;
    frame.onload = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); };
    document.body.append(frame);
    window.setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 60000);
  }
  async function share() {
    if (!file) return;
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* cancelled */ } }
    else { const url = URL.createObjectURL(file); const link = document.createElement("a"); link.href = url; link.download = file.name; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  return <details className="rounded-xl border p-3">
    <summary className="cursor-pointer font-medium">PDF önizleme</summary>
    <div className="mt-3 space-y-2"><Input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      {pdf && <><div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Önceki</Button>
        <span className="text-xs tabular-nums">{page} / {pdf.numPages}</span>
        <Button variant="outline" disabled={page >= pdf.numPages} onClick={() => setPage(page + 1)}>Sonraki</Button>
        <Button variant="outline" onClick={() => void share()}>Paylaş</Button>
        <Button variant="outline" onClick={print}>Yazdır</Button>
      </div><canvas ref={canvas} className="max-w-full rounded-lg border" aria-label="PDF sayfası" /></>}
      {error && <p role="status" className="text-xs">{error}</p>}
    </div>
  </details>;
}
