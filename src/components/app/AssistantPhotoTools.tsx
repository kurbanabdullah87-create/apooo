import { useEffect, useState, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Point = { x: number; y: number };
type Detector = { detect: (image: HTMLImageElement) => Promise<{ rawValue: string }[]> };

import { receiptLines, receiptTotal } from "@/core/receipt";
import { ExpenseForm } from "@/components/app/forms/ExpenseForm";
export function AssistantPhotoTools() {
  const [url, setUrl] = useState("");
  const [points, setPoints] = useState<Point[]>([]);
  const [reference, setReference] = useState("1");
  const [ocr, setOcr] = useState("");
  const [expense, select] = useState<{ label: string; amount: number }>();
  const [scanning, scan] = useState(false);
  const total = receiptTotal(ocr);
  const [notice, setNotice] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  function mark(event: MouseEvent<HTMLImageElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    setPoints((old) =>
      [
        ...old,
        {
          x: (event.clientX - rect.left) / rect.width,
          y: (event.clientY - rect.top) / rect.height,
        },
      ].slice(0, 4),
    );
  }
  async function readText() {
    const ctor = (window as Window & { TextDetector?: new () => Detector }).TextDetector;
    const image = document.getElementById("assistant-photo-image") as HTMLImageElement | null;
    if (!image || !image.complete || !image.naturalWidth) { setNotice("Fotoğraf henüz yüklenmedi."); return; }
    scan(true);
    try {
      let text = "";
      if (ctor) {
        try { text = (await new ctor().detect(image)).map((item) => item.rawValue).join("\n"); }
        catch { /* Use the local recognizer. */ }
      }
      if (!text.trim()) text = await (await import("@/lib/receipt-ocr")).recognizeReceipt(image);
      setOcr(text);
      setNotice("");
    } catch {
      setNotice("Metin okunamadı. Fotoğrafı yeniden seçin veya metni elle girin.");
    } finally {
      scan(false);
    }
  }
  const image =
    typeof document !== "undefined"
      ? (document.getElementById("assistant-photo-image") as HTMLImageElement | null)
      : null;
  const width = image?.naturalWidth || 1,
    height = image?.naturalHeight || 1;
  const distance = (a: Point, b: Point) => Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
  const scale = Number(reference.replace(",", "."));
  const estimate =
    points.length === 4 && scale > 0 && distance(points[0]!, points[1]!) > 0
      ? (distance(points[2]!, points[3]!) / distance(points[0]!, points[1]!)) * scale
      : null;
  return (
    <details className="rounded-2xl border bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold">
        Fotoğraf ölçümü ve fiş metni
      </summary>
      <div className="mt-3 space-y-3">
        <Input
          type="file"
          accept="image/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            setUrl(file ? URL.createObjectURL(file) : "");
            setPoints([]);
            setOcr("");
            setNotice("");
          }}
        />
        {url && (
          <div
            className={
              scanning ? "relative w-fit max-w-full receipt-scanning" : "relative w-fit max-w-full"
            }
          >
            <img
              id="assistant-photo-image"
              src={url}
              alt="Ölçüm için seçilen fotoğraf"
              onClick={mark}
              className="block max-h-80 max-w-full cursor-crosshair"
            />
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 size-full"
              aria-hidden="true"
            >
              {points.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x * 100}
                  cy={p.y * 100}
                  r="1"
                  fill={i < 2 ? "#16a34a" : "#2563eb"}
                />
              ))}
              {[0, 2].map((i) =>
                points[i] && points[i + 1] ? (
                  <line
                    key={i}
                    x1={points[i]!.x * 100}
                    y1={points[i]!.y * 100}
                    x2={points[i + 1]!.x * 100}
                    y2={points[i + 1]!.y * 100}
                    stroke={i ? "#2563eb" : "#16a34a"}
                    strokeWidth=".5"
                  />
                ) : null,
              )}
            </svg>
          </div>
        )}
        {url && (
          <>
            <p className="text-xs text-muted-foreground">
              Önce bilinen uzunluğun iki ucuna, sonra ölçülecek uzunluğun iki ucuna dokunun. Aynı
              düzlemdeki noktalar için yaklaşık sonuç verir.
            </p>
            <label className="text-xs">
              Referans uzunluk (metre)
              <Input
                value={reference}
                inputMode="decimal"
                onChange={(event) => setReference(event.target.value)}
              />
            </label>
            {estimate !== null && (
              <p className="text-sm font-medium">Yaklaşık {estimate.toFixed(2)} m</p>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setPoints([])}>
                Noktaları temizle
              </Button>
              <Button disabled={scanning} variant="outline" onClick={() => void readText()}>
                {scanning ? "Okunuyor…" : "Metni oku"}
              </Button>
            </div>
            {notice && (
              <p role="status" className="text-xs">
                {notice}
              </p>
            )}
          </>
        )}
        <textarea
          maxLength={12000}
          aria-label="Fiş metni"
          value={ocr}
          onChange={(event) => setOcr(event.target.value)}
          placeholder="Fiş metni"
          className="min-h-20 w-full rounded-lg border bg-background p-2 text-sm"
        />
        {receiptLines(ocr).length > 0 && (
          <ul className="space-y-1 text-xs" aria-label="Ayıklanan kalemler">
            {receiptLines(ocr).map((line, index) => (
              <li key={index} className="flex justify-between gap-2">
                <span>{line.label}</span>
                <button
                  type="button"
                  className="min-h-11 rounded-lg border px-2"
                  onClick={() => select(line)}
                >
                  {line.amount.toFixed(2)} TL · Gider taslağı
                </button>
              </li>
            ))}
          </ul>
        )}
        {total && (
          <Button onClick={() => select(total)}>
            Gider formuna aktar · {total.amount.toFixed(2)} TL
          </Button>
        )}
        {expense && (
          <ExpenseForm
            open
            initial={expense}
            onOpenChange={(v) => {
              if (!v) select(undefined);
            }}
          />
        )}
      </div>
    </details>
  );
}
