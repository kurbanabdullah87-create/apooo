import { useLanguage } from "@/lib/language";

export function AppLoadingState({ variant = "dashboard" }: { variant?: "dashboard" | "list" | "form" }) {
  const { t } = useLanguage();
  return (
    <main role="status" aria-live="polite" aria-label={t("Yükleniyor")} style={{ minHeight: "55dvh", display: "grid", placeItems: "center" }} className="overflow-hidden bg-background px-6 text-center">
      <div className="w-full max-w-6xl space-y-4" aria-hidden="true">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}><span aria-hidden="true" style={{ display: "inline-block", width: 24, height: 24, flex: "0 0 24px", border: "3px solid #315d51", borderTopColor: "#4bc9ad", borderRadius: "50%" }} /><span style={{ color: "#94a3b8", fontFamily: "system-ui, sans-serif" }}>{t("Yükleniyor…")}</span></div>
        {variant === "dashboard" ? <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="rounded-2xl border bg-card p-4"><div className="shimmer-skeleton h-3 w-20 rounded"/><div className="shimmer-skeleton mt-4 h-7 w-28 rounded"/></div>)}</div><div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]"><div className="rounded-2xl border bg-card p-4"><div className="shimmer-skeleton h-4 w-32 rounded"/><div className="shimmer-skeleton mt-5 h-56 rounded-xl"/></div><div className="rounded-2xl border bg-card p-4"><div className="shimmer-skeleton h-4 w-28 rounded"/>{Array.from({ length: 4 }, (_, i) => <div key={i} className="shimmer-skeleton mt-4 h-10 rounded-xl"/>)}</div></div></> : variant === "list" ? <><div className="flex gap-2"><span className="shimmer-skeleton h-10 flex-1 rounded-xl"/><span className="shimmer-skeleton h-10 w-24 rounded-xl"/></div>{Array.from({ length: 5 }, (_, i) => <div key={i} className="flex items-center gap-3 rounded-2xl border bg-card p-4"><span className="shimmer-skeleton size-10 rounded-xl"/><span className="min-w-0 flex-1"><span className="shimmer-skeleton block h-4 w-2/3 rounded"/><span className="shimmer-skeleton mt-2 block h-3 w-1/3 rounded"/></span><span className="shimmer-skeleton h-5 w-20 rounded"/></div>)}</> : <div className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <div key={i}><span className="shimmer-skeleton mb-2 block h-3 w-24 rounded"/><span className="shimmer-skeleton block h-11 rounded-xl"/></div>)}</div>}
      </div>
    </main>
  );
}
