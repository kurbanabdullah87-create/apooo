import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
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
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open || presentation !== "modal") return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => { document.body.style.overflow = previousOverflow; previousFocus?.focus(); };
  }, [open, presentation]);
  useEffect(() => {
    if (!open || presentation !== "modal" || !window.visualViewport) return;
    const viewport = window.visualViewport;
    const update = () => {
      backdropRef.current?.style.setProperty("--form-viewport-height", `${viewport.height}px`);
      backdropRef.current?.style.setProperty("--form-viewport-top", `${viewport.offsetTop}px`);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => { viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); };
  }, [open, presentation]);
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && !busy) {
      event.preventDefault();
      onOpenChange(false);
    }
    if (event.key === "Tab" && presentation === "modal") {
      const elements = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], summary, [tabindex]:not([tabindex="-1"])'
      ) ?? []).filter(element => element.getClientRects().length > 0);
      const first = elements[0], last = elements[elements.length - 1];
      if (!first || !last) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  };

  const content = open && <div ref={backdropRef} className={presentation === "page" ? "mx-auto w-full max-w-3xl" : "app-dialog-backdrop app-form-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-2 sm:p-4"} onClick={(event) => { if (presentation === "modal" && event.target === event.currentTarget && !busy) onOpenChange(false); }} onKeyDown={handleKeyDown}>
      <section ref={panelRef} tabIndex={presentation === "modal" ? -1 : undefined} {...(presentation === "modal" ? { role: "dialog", "aria-modal": true } : {})} aria-labelledby={titleId} className={`relative flex w-full flex-col gap-0 rounded-3xl border bg-background p-0 text-foreground shadow-2xl outline-none ${presentation === "modal" ? "app-dialog-panel min-h-0 max-h-[calc(100dvh-1rem)] max-w-3xl overflow-hidden" : "max-w-3xl"}`}>
        <header className="shrink-0 p-4 pr-12">
          <h2 id={titleId} className="text-lg font-semibold leading-none tracking-tight">{title}</h2>
          <button type="button" aria-label={t("Kapat")} disabled={busy} onClick={() => onOpenChange(false)} className="absolute right-4 top-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring"><span aria-hidden="true">×</span></button>
        </header>
        <form
          ref={formRef}
          className={presentation === "modal" ? "modal-scroll-area min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-y-contain px-4 pb-4 pt-2" : "min-w-0 space-y-4 px-4 pb-4 pt-2"}
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          onFocusCapture={(event) => { const target = event.target; if (target instanceof HTMLInputElement && target.type === "number") target.dataset.quickNumber = "true"; }}
        >
          {children}
          <details className="rounded-xl border px-3 py-2 text-sm">
            <summary className="cursor-pointer py-1 font-medium text-muted-foreground">{t("Hızlı miktar")}</summary>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label={t("Hızlı miktar artırma")}>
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
          </details>
        </form>
        <div className="z-20 shrink-0 space-y-2 border-t bg-background/95 px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-3">
          {!canSubmit && submitHint && <p role="alert" className="text-center text-xs text-destructive">{submitHint}</p>}
          <Button type="submit" form={undefined} className="h-12 w-full text-base" disabled={busy || !canSubmit} onClick={() => {
            const form = formRef.current; if (form) { if (!form.reportValidity()) return; form.requestSubmit(); }
          }}>
            {busy && <Loader2 className="animate-spin" />}{submitLabel}
          </Button>
        </div>
      </section>
      </div>;
  return <>
    {trigger && <span className="contents" onClick={() => onOpenChange(true)}>{trigger}</span>}
    {presentation === "modal" && typeof document !== "undefined" && content ? createPortal(content, document.body) : content}
  </>;
}
