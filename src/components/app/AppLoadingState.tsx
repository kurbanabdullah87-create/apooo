import { useLanguage } from "@/lib/language";

export function AppLoadingState() {
  const { t } = useLanguage();
  return (
    <main role="status" aria-live="polite" className="grid min-h-dvh place-items-center overflow-hidden bg-[radial-gradient(ellipse_at_top,_hsl(var(--primary)/.12),_transparent_55%)] px-6 text-center">
      <div className="w-full max-w-xs animate-in fade-in duration-300">
        <div className="relative mx-auto mb-5 grid size-16 place-items-center rounded-[1.35rem] border border-primary/20 bg-card shadow-[0_12px_45px_-18px_hsl(var(--primary)/.55)]">
          <img src="/brand-mark-v3.svg" alt="" className="size-10 rounded-xl" />
          <span className="absolute -right-1 -top-1 size-3 rounded-full bg-primary ring-4 ring-background animate-pulse" />
        </div>
        <p className="text-base font-semibold tracking-tight text-foreground">{t("Ekran hazırlanıyor")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t("Kayıtların güvenle eşitleniyor")}</p>
        <div className="mx-auto mt-5 flex w-24 items-center justify-center gap-1.5" aria-hidden="true">
          <span className="size-1.5 animate-pulse rounded-full bg-primary [animation-delay:-200ms]" />
          <span className="size-1.5 animate-pulse rounded-full bg-primary [animation-delay:-100ms]" />
          <span className="size-1.5 animate-pulse rounded-full bg-primary" />
        </div>
      </div>
      <span className="sr-only">{t("Yükleniyor")}</span>
    </main>
  );
}
