import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptic";

const THRESHOLD = 96;

export function SwipeRow({ children, onDelete, onComplete, onEdit, onDefer, className }: { children: ReactNode; onDelete?: (() => void) | undefined; onComplete?: (() => void) | undefined; onEdit?: (() => void) | undefined; onDefer?: (() => void) | undefined; className?: string | undefined }) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const horizontal = useRef(false);
  const [dx, setDx] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [showNudge, setShowNudge] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem("app_swipe_nudge_seen")) {
        localStorage.setItem("app_swipe_nudge_seen", "1");
        setShowNudge(true);
        const timer = window.setTimeout(() => setShowNudge(false), 420);
        return () => window.clearTimeout(timer);
      }
    } catch { /* Storage can be unavailable in private browsing. */ }
    return undefined;
  }, []);

  return (
    <div className={cn("relative overflow-hidden rounded-xl", className)}>
      <div className={`absolute inset-0 flex items-center px-5 text-white ${onComplete && onDelete ? "justify-between bg-gradient-to-r from-emerald-600 via-emerald-600 to-destructive" : onComplete ? "justify-start bg-emerald-600" : "justify-end bg-destructive"}`}>
        {onComplete ? <span className="flex items-center gap-2 text-xs font-semibold"><Check className="size-5"/>Tamamlandı</span> : <span/>}
        {onDelete && <span className="flex items-center gap-2 text-xs font-semibold">Arşivle <Trash2 className="size-5"/></span>}
        {(onEdit || onDefer) && <div className="ml-auto flex h-full items-center gap-1">
          {onEdit && <button type="button" tabIndex={dx < -96 ? 0 : -1} className="rounded-lg bg-black/20 px-2 py-3 text-xs" onClick={() => { setDx(0); onEdit(); }}>Düzenle</button>}
          {onDefer && <button type="button" tabIndex={dx < -96 ? 0 : -1} className="rounded-lg bg-black/20 px-2 py-3 text-xs" onClick={() => { setDx(0); onDefer(); }}>Ertele</button>}
        </div>}
      </div>
      <div
        className={cn("relative bg-card transition-transform duration-150", showNudge && "swipe-row-nudge", exiting && "swipe-row-exit")}
        style={{ transform: `translateX(${dx}px)`, transitionDuration: start.current ? "0ms" : undefined }}
        onTouchStart={(e) => {
          start.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY };
          horizontal.current = false;
        }}
        onTouchMove={(e) => {
          if (!start.current) return;
          const mx = e.touches[0]!.clientX - start.current.x;
          const my = e.touches[0]!.clientY - start.current.y;
          if (!horizontal.current && Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my)) horizontal.current = true;
          if (horizontal.current) setDx(Math.max(onEdit || onDefer ? -160 : onDelete ? -140 : 0, Math.min(onComplete ? 140 : 0, mx)));
        }}
        onTouchEnd={() => {
          start.current = null;
          if (dx < -THRESHOLD && (onEdit || onDefer)) { setDx(-160); haptic.medium(); return; }
          if (dx < -THRESHOLD && onDelete && !exiting) {
            setExiting(true);
            haptic.medium();
            window.setTimeout(onDelete, 220);
          }
          else if (dx > THRESHOLD && onComplete) onComplete();
          if (!exiting) setDx(0);
        }}
        onTouchCancel={() => { start.current = null; horizontal.current = false; setDx(0); }}
      >
        {children}
      </div>
    </div>
  );
}
