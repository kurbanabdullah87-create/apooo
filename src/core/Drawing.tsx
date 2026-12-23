import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { saveFile } from "@/lib/file-transfer";
import { toast } from "sonner";
import { closest, measure, parseMarks, type Mark } from "./points";

export function Drawing({
  id,
  image,
  en,
  put,
  values,
}: {
  id: number;
  image: string;
  en: boolean;
  put: (k: string, v: string) => void;
  values: Record<string, string>;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [bg, load] = useState<HTMLImageElement>();
  const [marks, change] = useState<Mark[]>(() => parseMarks(values.marks ?? "[]"));
  const [mode, tool] = useState("line"),
    [text, label] = useState(""),
    [temp, move] = useState<Mark | null>(null);
  const [rgb, pick] = useState<number[]>(() =>
    /^\d{1,3},\d{1,3},\d{1,3}$/.test(values.sample ?? "")
      ? values.sample!.split(",").map(Number)
      : [],
  );
  const sketch = id === 34,
    ruler = id === 31,
    sampler = id === 30;
  useEffect(() => {
    load(undefined);
    if (!image) return;
    const source = new Image();
    source.onload = () => load(source);
    source.src = image;
    return () => {
      source.onload = null;
    };
  }, [image]);
  useEffect(() => {
    if (!ref.current) return;
    const c = ref.current,
      ctx = c.getContext("2d")!;
    c.width = bg?.width ?? 960;
    c.height = bg?.height ?? 720;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    if (bg) ctx.drawImage(bg, 0, 0);
    if (sketch) {
      ctx.fillStyle = "#cbd5e1";
      for (let x = 0; x < c.width; x += 24)
        for (let y = 0; y < c.height; y += 24) ctx.fillRect(x, y, 3, 3);
    }
    const size = Math.max(2, c.width / 180);
    for (const [i, m] of (temp ? [...marks, temp] : marks).entries()) {
      const { a, b } = m;
      ctx.strokeStyle = sketch
        ? m.mode === "door"
          ? "#c65d12"
          : m.mode === "window"
            ? "#0a79bb"
            : "#102538"
        : ruler && i === 0
          ? "#10d3b5"
          : "#e73636";
      ctx.lineWidth = size;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      if (m.mode === "room") ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
      else {
        ctx.lineTo(b.x, b.y);
        if (m.mode === "door") {
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          ctx.arc(a.x, a.y, Math.hypot(b.x - a.x, b.y - a.y), angle, angle + Math.PI / 2);
          ctx.lineTo(a.x, a.y);
        }
        if (m.mode === "arrow") {
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          for (const d of [-0.52, 0.52]) {
            ctx.moveTo(b.x, b.y);
            ctx.lineTo(b.x - 5 * size * Math.cos(angle + d), b.y - 5 * size * Math.sin(angle + d));
          }
        }
        if (m.mode === "window") {
          ctx.moveTo(a.x + size * 2, a.y + size * 2);
          ctx.lineTo(b.x + size * 2, b.y + size * 2);
        }
      }
      ctx.stroke();
      if (m.text) {
        ctx.font = "bold " + size * 5 + "px system-ui";
        ctx.lineWidth = size;
        ctx.strokeStyle = "#fff";
        ctx.strokeText(m.text, a.x, a.y - size * 2);
        ctx.fillStyle = "#12213a";
        ctx.fillText(m.text, a.x, a.y - size * 2);
      }
    }
  }, [marks, temp, bg, sketch, ruler]);
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget,
      b = c.getBoundingClientRect(),
      snap = sketch ? 24 : 1;
    return {
      x: Math.max(
        0,
        Math.min(c.width - 1, Math.round(((e.clientX - b.left) * c.width) / b.width / snap) * snap),
      ),
      y: Math.max(
        0,
        Math.min(
          c.height - 1,
          Math.round(((e.clientY - b.top) * c.height) / b.height / snap) * snap,
        ),
      ),
    };
  }
  function commit(next: Mark[]) {
    change(next);
    put("marks", JSON.stringify(next));
  }
  const hex = rgb.length ? "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("") : "";
  if (!sketch && !bg) return <p>{en ? "Choose a photo first" : "Önce bir fotoğraf seçin"}</p>;
  const cm = measure(marks, Number(values.reference));
  return (
    <section className="space-y-2">
      {ruler ? (
        <>
          <label>
            {en ? "Reference length (cm)" : "Referans uzunluğu (cm)"}
            <input
              type="number"
              min="0.01"
              step="any"
              value={values.reference ?? ""}
              onChange={(e) => put("reference", e.target.value)}
            />
          </label>
          <p>
            {en
              ? "Trace a reference, then the target in the same plane. Approximate."
              : "Önce referansı, sonra aynı düzlemdeki hedefi çizin. Sonuç yaklaşık değerdir."}
          </p>
        </>
      ) : sampler ? (
        <p>
          {en
            ? "Tap a colour. Add your reference palette below."
            : "Renge dokunun. Referans renk listenizi aşağıya ekleyin."}
        </p>
      ) : (
        <>
          <select
            aria-label={en ? "Tool" : "Araç"}
            value={mode}
            onChange={(e) => tool(e.target.value)}
          >
            {[
              ["line", "Çizgi", "Line"],
              ["arrow", "Ok", "Arrow"],
              ["room", "Oda", "Room"],
              ["window", "Pencere", "Window"],
              ["door", "Kapı", "Door"],
            ]
              .slice(0, sketch ? 5 : 2)
              .map((m) => (
                <option key={m[0]} value={m[0]}>
                  {m[en ? 2 : 1]}
                </option>
              ))}
          </select>
          <input
            placeholder={en ? "Dimension or label" : "Ölçü veya etiket"}
            maxLength={35}
            value={text}
            onChange={(e) => label(e.target.value)}
          />
        </>
      )}
      <canvas
        ref={ref}
        className="touch-none w-full rounded-xl"
        aria-label={en ? "Drawing surface" : "Çizim alanı"}
        onPointerDown={(e) => {
          const a = point(e);
          if (sampler) {
            const sample = Array.from(
              e.currentTarget.getContext("2d")!.getImageData(a.x, a.y, 1, 1).data.slice(0, 3),
            );
            pick(sample);
            put("sample", sample.join(","));
            return;
          }
          if (marks.length >= 24 || (ruler && marks.length === 2)) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          move({ a, b: a, mode, text });
        }}
        onPointerMove={(e) => {
          if (temp) move({ ...temp, b: point(e) });
        }}
        onPointerUp={(e) => {
          if (temp) commit([...marks, { ...temp, b: point(e) }]);
          move(null);
        }}
        onPointerCancel={() => move(null)}
      />
      {sampler ? (
        <>
          <textarea
            placeholder="RAL / Pantone · CODE #rrggbb"
            maxLength={4800}
            value={values.palette ?? ""}
            onChange={(e) => put("palette", e.target.value)}
          />
          {hex && (
            <output>
              <span className="inline-block w-6 h-6 border" style={{ background: hex }} /> {hex} ≈{" "}
              {closest(rgb, values.palette ?? "") ?? "—"}
            </output>
          )}
        </>
      ) : (
        <div className="actions">
          <Button type="button" disabled={!marks.length} onClick={() => commit(marks.slice(0, -1))}>
            {en ? "Undo" : "Geri al"}
          </Button>
          <Button
            type="button"
            onClick={() =>
              ref.current!.toBlob((b) => {
                if (b) void saveFile(b, "plan.png").catch(() => toast.error("PNG"));
              })
            }
          >
            PNG ↓
          </Button>
        </div>
      )}
      {cm !== null && <output>≈ {cm} cm</output>}
    </section>
  );
}
