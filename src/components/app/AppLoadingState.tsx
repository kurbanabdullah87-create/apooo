import { useLanguage } from "@/lib/language";

export function AppLoadingState(_props: { variant?: "dashboard" | "list" | "form" }) {
  const { t } = useLanguage();
  const entry = typeof window !== "undefined" && ["/", "/auth"].includes(window.location.pathname);
  const message = entry ? "Giriş ekranı hazırlanıyor…" : "Çalışma alanınız hazırlanıyor…";
  return (
    <div role="status" aria-live="polite" className="flex min-h-24 items-center justify-center px-4 py-4">
      <div className="flex max-w-full items-center gap-3 rounded-2xl border border-primary/20 bg-card px-4 py-3 shadow-sm">
        <img src="/yevmiye-icon-96.png" alt="" className="size-10 shrink-0 rounded-full" />
        <div className="min-w-0"><p className="text-sm font-semibold text-foreground">Yevmiyelerim</p>
          <p className="text-xs text-muted-foreground">{t(message)}</p>
          <span aria-hidden="true" className="mt-2 block h-0.5 w-24 overflow-hidden rounded-full bg-primary/15"><span className="block h-full w-1/2 rounded-full bg-primary motion-safe:animate-pulse" /></span>
        </div>
      </div>
    </div>
  );
}
