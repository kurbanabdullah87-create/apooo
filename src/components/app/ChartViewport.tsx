import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function ChartViewport({ children, height }: { children: ReactNode; height: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "160px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const placeholder = <Skeleton className="h-full w-full rounded-xl" aria-label="Grafik yükleniyor"/>;
  return <div ref={ref} className={height}>{visible ? <Suspense fallback={placeholder}>{children}</Suspense> : placeholder}</div>;
}
