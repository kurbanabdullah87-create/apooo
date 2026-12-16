import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { haptic } from "@/lib/haptic";

export function SwipeActionRow({ children, label, onAction, className }: { children: ReactNode; label: string; onAction: () => void; className?: string }) {
  const [offset, setOffset] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const crossed = useRef(false);
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    if (Math.abs(dx) < Math.abs(dy) || dx > 0) return;
    event.preventDefault();
    const next = Math.max(-92, Math.min(0, dx));
    setOffset(next);
    if (next < -70 && !crossed.current) { crossed.current = true; haptic.medium(); }
    if (next > -55) crossed.current = false;
  };
  const finish = () => { if (!start.current) return; setOffset((value) => value < -62 ? -92 : 0); start.current = null; };
  return <li className={`swipe-action-row ${className ?? ""}`}>
    <div className="swipe-action-reveal"><button type="button" aria-label={label} onClick={() => { setOffset(0); onAction(); }}><ArrowUpRight className={`swipe-action-icon size-4 ${offset <= -70 ? "is-ready" : ""}`}/>{label}</button></div>
    <div className="swipe-action-content" style={{ transform: `translate3d(${offset}px,0,0)` }} onPointerDown={(event) => { if (event.pointerType !== "mouse") start.current = { x: event.clientX, y: event.clientY }; }} onPointerMove={onMove} onPointerUp={finish} onPointerCancel={finish}>{children}</div>
  </li>;
}
