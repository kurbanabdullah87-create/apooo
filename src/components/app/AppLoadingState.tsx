import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/language";

export function AppLoadingState() {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 150);
    return () => window.clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <main role="status" aria-live="polite" aria-label={t("Yükleniyor")} className="grid min-h-[55dvh] place-items-center overflow-hidden px-6 text-center">
      <div className="app-loading-stage" aria-hidden="true">
        <span className="app-loading-mark">
          <img src="/brand-mark-v3.svg" alt="" />
        </span>
      </div>
    </main>
  );
}
