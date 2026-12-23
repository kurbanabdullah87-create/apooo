import { useEffect, useRef } from "react";
export function OrbitDust({ busy, listening }: { busy: boolean; listening: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!,
      ctx = el.getContext("2d"),
      root = document.documentElement;
    if (!ctx || !window.IntersectionObserver) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      visible = false,
      previous = 0;
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (now - previous < 40 || !ctx) return;
      previous = now;
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      if (w !== el.width || h !== el.height) {
        el.width = w;
        el.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = getComputedStyle(el).color;
      const span = Math.min(w, h);
      for (let i = 0; i < 46; i++) {
        const angle = i * 2.4 + now * (busy ? 0.0007 : 0.00012);
        const t = (i / 46 + now / (busy ? 1400 : 5800)) % 1;
        const radius = span * (0.13 + (busy ? 1 - t : t) * 0.35);
        ctx.globalAlpha = 0.72 * Math.sin(Math.PI * t);
        ctx.beginPath();
        ctx.arc(
          w / 2 + radius * Math.cos(angle),
          h / 2 + radius * Math.sin(angle),
          listening ? 2.5 : 1.3,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    function update() {
      cancelAnimationFrame(frame);
      if (
        visible &&
        !document.hidden &&
        !reduced.matches &&
        root.dataset.motion === "full" &&
        root.dataset.motionHeavy !== "false"
      )
        frame = requestAnimationFrame(draw);
      else ctx?.clearRect(0, 0, el.width, el.height);
    }
    const viewport = new IntersectionObserver((entries) => {
      visible = !!entries[0]?.isIntersecting;
      update();
    });
    viewport.observe(el);
    const observer = new MutationObserver(update);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-motion", "data-motion-heavy"],
    });
    reduced.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      viewport.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [busy, listening]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full text-primary"
    />
  );
}
