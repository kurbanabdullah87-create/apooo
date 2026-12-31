import { useLanguage } from "@/lib/language";

export function AppLoadingState(_props: { variant?: "dashboard" | "list" | "form" }) {
  const { t } = useLanguage();
  return (
    <div role="status" aria-live="polite" aria-label={t("Yükleniyor")} className="flex min-h-12 items-center justify-center gap-2 px-4 text-sm text-muted-foreground">
      <span aria-hidden="true" className="size-4 rounded-full border-2 border-primary/25 border-t-primary" />{t("Yükleniyor…")}
    </div>
  );
}
