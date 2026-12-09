import { useLanguage } from "@/lib/language";

export function AppLoadingState() {
  const { t } = useLanguage();
  return (
    <main role="status" aria-live="polite" aria-label={t("Yükleniyor")} className="grid min-h-[55dvh] place-items-center overflow-hidden px-6 text-center">
      <div className="relative grid size-28 place-items-center">
        <span aria-hidden="true" className="absolute inset-0 rounded-[2rem] border border-primary/20 animate-ping [animation-duration:2.4s]" />
        <span aria-hidden="true" className="absolute inset-2 rounded-[1.7rem] border border-primary/35 animate-pulse" />
        <img src="/brand-mark-v3.svg" alt={t("Yevmiyelerim")} className="relative size-20 rounded-[1.5rem] object-contain drop-shadow-[0_12px_28px_hsl(var(--primary)/.35)] animate-in fade-in zoom-in-90 duration-500" />
      </div>
    </main>
  );
}
