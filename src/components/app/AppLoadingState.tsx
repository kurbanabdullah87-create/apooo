import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/language";

export function AppLoadingState({ variant = "dashboard" }: { variant?: "dashboard" | "list" | "form" }) {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 150);
    return () => window.clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <main role="status" aria-live="polite" aria-label={t("Yükleniyor")} className="grid min-h-[55dvh] place-items-center overflow-hidden px-6 text-center">
      <div className="w-full max-w-6xl space-y-4" aria-hidden="true">
        <div className="flex items-center gap-3"><span className="app-loading-mark grid size-10 place-items-center rounded-2xl bg-primary/10"><img src="/brand-mark-v3.svg" alt="" className="size-7" /></span><span className="shimmer-skeleton h-6 w-40 rounded-lg"/></div>
        {variant === "dashboard" ? <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="rounded-2xl border bg-card p-4"><div className="shimmer-skeleton h-3 w-20 rounded"/><div className="shimmer-skeleton mt-4 h-7 w-28 rounded"/></div>)}</div><div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]"><div className="rounded-2xl border bg-card p-4"><div className="shimmer-skeleton h-4 w-32 rounded"/><div className="shimmer-skeleton mt-5 h-56 rounded-xl"/></div><div className="rounded-2xl border bg-card p-4"><div className="shimmer-skeleton h-4 w-28 rounded"/>{Array.from({ length: 4 }, (_, i) => <div key={i} className="shimmer-skeleton mt-4 h-10 rounded-xl"/>)}</div></div></> : variant === "list" ? <><div className="flex gap-2"><span className="shimmer-skeleton h-10 flex-1 rounded-xl"/><span className="shimmer-skeleton h-10 w-24 rounded-xl"/></div>{Array.from({ length: 5 }, (_, i) => <div key={i} className="flex items-center gap-3 rounded-2xl border bg-card p-4"><span className="shimmer-skeleton size-10 rounded-xl"/><span className="min-w-0 flex-1"><span className="shimmer-skeleton block h-4 w-2/3 rounded"/><span className="shimmer-skeleton mt-2 block h-3 w-1/3 rounded"/></span><span className="shimmer-skeleton h-5 w-20 rounded"/></div>)}</> : <div className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <div key={i}><span className="shimmer-skeleton mb-2 block h-3 w-24 rounded"/><span className="shimmer-skeleton block h-11 rounded-xl"/></div>)}</div>}
      </div>
    </main>
  );
}
