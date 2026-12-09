import { useRef, useState } from "react";

const points = Array.from({ length: 9 }, (_, index) => ({ id: String(index), x: 16 + (index % 3) * 34, y: 16 + Math.floor(index / 3) * 34 }));

export function PatternGrid({ value, onChange, disabled = false, label = "Güvenlik deseni", tone = "neutral" }: { value: string; onChange: (value: string) => void; disabled?: boolean; label?: string; tone?: "neutral" | "error" | "success" }) {
  const drawing = useRef(false);
  const [cursor, setCursor] = useState({ x: 50, y: 50 });
  const addPoint = (id: string) => { if (!disabled && !value.includes(id)) onChange(value + id); };
  const pickPoint = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drawing.current || disabled) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setCursor({ x, y });
    const nearest = points.reduce((best, point) => Math.hypot(point.x - x, point.y - y) < Math.hypot(best.x - x, best.y - y) ? point : best);
    if (Math.hypot(nearest.x - x, nearest.y - y) < 16) addPoint(nearest.id);
  };
  const selected = [...value].map((id) => points[Number(id)]!).filter(Boolean);
  return <div role="group" aria-label={label} className={`pattern-grid relative mx-auto grid aspect-square w-full max-w-56 grid-cols-3 grid-rows-3 touch-none rounded-3xl border bg-card/70 p-4 shadow-inner ${disabled ? "opacity-70" : ""} ${tone === "error" ? "pattern-error" : tone === "success" ? "pattern-success" : ""}`} onPointerMove={pickPoint} onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }}>
    <svg aria-hidden="true" viewBox="0 0 100 100" className="pointer-events-none absolute inset-4 size-[calc(100%-2rem)] overflow-visible"><polyline points={selected.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke="currentColor" className="text-primary" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity=".8"/>{drawing.current && selected.length > 0 && <line x1={selected[selected.length - 1]!.x} y1={selected[selected.length - 1]!.y} x2={cursor.x} y2={cursor.y} stroke="currentColor" className="text-primary" strokeWidth="2.5" strokeLinecap="round" opacity=".45"/>}</svg>
    {points.map((point) => <button key={point.id} type="button" aria-label={`Desen noktası ${Number(point.id) + 1}${value.includes(point.id) ? ", seçildi" : ""}`} disabled={disabled} onPointerDown={(event) => { event.preventDefault(); drawing.current = true; event.currentTarget.setPointerCapture(event.pointerId); addPoint(point.id); }} onClick={() => addPoint(point.id)} className={`pattern-dot z-10 m-auto size-7 rounded-full border-2 transition duration-150 active:scale-125 ${value.includes(point.id) ? "scale-110 border-primary bg-primary shadow-[0_0_18px_var(--primary)]" : "border-muted-foreground/60 bg-background hover:border-primary"}`}/>) }
  </div>;
}
