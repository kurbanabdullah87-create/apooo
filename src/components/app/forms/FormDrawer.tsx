import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/language";

export function FormDrawer({
  open,
  onOpenChange,
  title,
  onSubmit,
  busy,
  submitLabel = "Kaydet",
  canSubmit = true,
  submitHint,
  trigger,
  presentation = "modal",
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  onSubmit: () => void | Promise<void>;
  busy?: boolean;
  submitLabel?: string;
  canSubmit?: boolean;
  submitHint?: string | undefined;
  trigger?: ReactNode;
  presentation?: "modal" | "page";
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const formRef = useRef<HTMLFormElement>(null);
  const titleId = useId();
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && !busy) {
      event.preventDefault();
      onOpenChange(false);
    }
  };

  return (
    <>
      {trigger && <span className="contents" onClick={() => onOpenChange(true)}>{trigger}</span>}
      {open && <div className={presentation === "page" ? "mx-auto w-full max-w-3xl" : "app-dialog-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-2 sm:p-4"} onClick={(event) => { if (presentation === "modal" && event.target === event.currentTarget && !busy) onOpenChange(false); }} onKeyDown={handleKeyDown}>
      <section {...(presentation === "modal" ? { role: "dialog", "aria-modal": true } : {})} aria-labelledby={titleId} className={`relative flex w-full flex-col gap-0 overflow-hidden rounded-3xl border bg-background p-0 text-foreground shadow-2xl ${presentation === "modal" ? "app-dialog-panel max-h-[92dvh] max-w-3xl" : "max-w-3xl"}`}>
        <header className="shrink-0 p-4 pr-12">
          <h2 id={titleId} className="text-lg font-semibold leading-none tracking-tight">{title}</h2>
          <button type="button" aria-label={t("Kapat")} disabled={busy} onClick={() => onOpenChange(false)} className="absolute right-4 top-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring"><span aria-hidden="true">×</span></button>
        </header>
        <form
          ref={formRef}
          className="modal-scroll-area min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 pb-4 pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          onFocusCapture={(event) => { const target = event.target; if (target instanceof HTMLInputElement && target.type === "number") target.dataset.quickNumber = "true"; }}
        >
          {children}
        </form>
        <div className="z-20 shrink-0 space-y-2 border-t bg-background/95 px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-3">
          <div className="grid grid-cols-4 gap-2" aria-label={t("Hızlı miktar artırma")}>
            {[["+500 ₺", 500], ["+1.000 ₺", 1000], ["+1 Saat", 1], ["+0,5 Saat", 0.5]].map(([label, amount], index) => <Button key={String(label)} type="button" variant="secondary" className="h-9 px-1 text-[11px]" onClick={(event) => {
              const form = formRef.current;
              const target = form?.querySelector<HTMLInputElement>('input[type="number"]:focus') ?? form?.querySelector<HTMLInputElement>('input[type="number"][data-quick-number="true"]');
              if (!target) return;
              const labelText = target.id ? document.querySelector(`label[for="${CSS.escape(target.id)}"]`)?.textContent?.toLocaleLowerCase("tr-TR") ?? "" : "";
              const isHours = /saat|süre|hours|duration/i.test(`${target.id} ${labelText}`);
              const value = Number(target.value || 0) + Number(amount) * (isHours ? 1 : index < 2 ? 1 : 0);
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
              setter?.call(target, String(Math.round(value * 100) / 100)); target.dispatchEvent(new Event("input", { bubbles: true })); target.dispatchEvent(new Event("change", { bubbles: true })); target.focus();
            }}>{t(String(label))}</Button>)}
          </div>
          {!canSubmit && submitHint && <p role="alert" className="text-center text-xs text-destructive">{submitHint}</p>}
          <Button type="submit" form={undefined} className="h-12 w-full text-base" disabled={busy || !canSubmit} onClick={() => {
            const form = formRef.current; if (form) { if (!form.reportValidity()) return; form.requestSubmit(); }
          }}>
            {busy && <Loader2 className="animate-spin" />}{submitLabel}
          </Button>
        </div>
      </section>
      </div>}
    </>
  );
}
