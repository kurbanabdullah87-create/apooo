import { FieldShortcuts } from "@/core/FieldShortcuts";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Capacitor } from "@capacitor/core";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/language";
import { useFormDraft } from "@/lib/form-draft";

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
  const draft = useFormDraft(open, title, formRef);
  const backdropRef = useRef<HTMLDivElement>(null);
  const dirty = useRef(false);
  const closeRef = useRef<() => void>(() => {});
  closeRef.current = () => {
    if (!busy && (!dirty.current || window.confirm("Kaydedilmemiş değişiklikler var. Pencereyi kapatmak istiyor musunuz?"))) {
      draft.keepDraft();
      dirty.current = false;
      onOpenChange(false);
    }
  };
  useEffect(() => { if (!open) dirty.current = false; }, [open]);
  useEffect(() => {
    if (!open || presentation !== "modal") return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    backdropRef.current?.querySelector<HTMLElement>("[role=dialog]")?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [open, presentation]);
  useEffect(() => {
    if (!open || presentation !== "modal") return;
    const viewport = window.visualViewport;
    const resize = () => {
      const node = backdropRef.current;
      if (!node || !viewport) return;
      node.style.setProperty("--form-viewport-height", viewport.height + "px");
      node.style.setProperty("--form-viewport-top", viewport.offsetTop + "px");
      const active = document.activeElement;
      if (active instanceof HTMLElement && formRef.current?.contains(active)) active.scrollIntoView?.({ block: "nearest" });
    };
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    let disposed = false;
    let removeBack: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      void import("@capacitor/app").then(({ App }) => App.addListener("backButton", () => closeRef.current()))
        .then((handle) => { if (disposed) void handle.remove(); else removeBack = () => void handle.remove(); });
    }
    return () => {
      disposed = true;
      removeBack?.();
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
    };
  }, [open, presentation]);
  const titleId = useId();
  const [field, setField] = useState<HTMLInputElement | null>(null);
  const drag = useRef<{ start: number; pointer: number } | null>(null);
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && !busy) {
      event.preventDefault();
      closeRef.current();
    }
    if (event.key === "Tab" && presentation === "modal") {
      const items = Array.from(backdropRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
      ) ?? []).filter(el => el.getClientRects().length > 0);
      const first = items[0], last = items[items.length - 1];
      if (!first || !last) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement?.getAttribute("role") === "dialog")) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
  };

  const renderDrawer = () => (
        <div
          ref={backdropRef}
          style={presentation === "modal" ? { top: "var(--form-viewport-top, 0px)", bottom: "auto", height: "var(--form-viewport-height, 100dvh)" } : undefined}
          className={
            presentation === "page"
              ? "mx-auto w-full max-w-3xl"
              : "app-dialog-backdrop fixed inset-0 z-[1000] flex items-center justify-center bg-black/55 p-2 sm:p-4"
          }
          onClick={(event) => {
            if (presentation === "modal" && event.target === event.currentTarget && !busy)
              closeRef.current();
          }}
          onKeyDown={handleKeyDown}
        >
          <section
            {...(presentation === "modal" ? { role: "dialog", "aria-modal": true, tabIndex: -1 } : {})}
            aria-labelledby={titleId}
            className={`relative flex w-full flex-col gap-0 overflow-hidden rounded-3xl border bg-background p-0 text-foreground shadow-2xl ${presentation === "modal" ? "app-dialog-panel max-h-full max-w-3xl outline-none" : "max-w-3xl"}`}
          >
            {presentation === "modal" && (
              <div
                aria-hidden="true"
                className="flex h-7 shrink-0 touch-none justify-center pt-3 sm:hidden"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = { start: e.clientY, pointer: e.pointerId };
                }}
                onPointerMove={(e) => {
                  if (drag.current?.pointer === e.pointerId)
                    e.currentTarget.parentElement!.style.translate =
                      "0 " + Math.max(0, e.clientY - drag.current.start) + "px";
                }}
                onPointerCancel={(e) => {
                  e.currentTarget.parentElement!.style.translate = "";
                  drag.current = null;
                }}
                onPointerUp={(e) => {
                  e.currentTarget.parentElement!.style.translate = "";
                  if (
                    drag.current?.pointer === e.pointerId &&
                    e.clientY - drag.current.start > 100 &&
                    !busy
                  )
                    closeRef.current();
                  drag.current = null;
                }}
              >
                <div className="h-1 w-10 rounded-full bg-muted-foreground/50" />
              </div>
            )}
            <header className="shrink-0 p-4 pr-12">
              <h2 id={titleId} className="text-lg font-semibold leading-none tracking-tight">
                {title}
              </h2>
              {draft.available && <Button type="button" variant="outline" size="sm" onClick={draft.restore}>Taslağı aç</Button>}
              <button
                type="button"
                aria-label={t("Kapat")}
                disabled={busy}
                onClick={() => closeRef.current()}
                className="absolute right-4 top-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <span aria-hidden="true">×</span>
              </button>
            </header>
            <form
              ref={formRef}
              className="modal-scroll-area min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 pb-4 pt-2"
              onChangeCapture={() => { dirty.current = true; draft.record(); }}
              onSubmit={(e) => {
                e.preventDefault();
                draft.markSubmitted();
                onSubmit();
              }}
              onFocusCapture={(event) => {
                const target = event.target;
                if (target instanceof HTMLElement) requestAnimationFrame(() => target.scrollIntoView?.({ block: "nearest" }));
                setField(
                  target instanceof HTMLInputElement &&
                    ["number", "date"].includes(target.type) &&
                    !target.readOnly
                    ? target
                    : null,
                );
              }}
            >
              {children}
            </form>
            <div className="z-20 shrink-0 space-y-2 border-t bg-background/95 px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-3">
              {field && field.isConnected && formRef.current?.contains(field) && (
                <FieldShortcuts
                  key={String(Array.from(formRef.current.elements).indexOf(field))}
                  field={field}
                />
              )}
              {!canSubmit && submitHint && (
                <p role="alert" className="text-center text-xs text-destructive">
                  {submitHint}
                </p>
              )}
              <Button
                type="submit"
                form={undefined}
                className="h-12 w-full text-base"
                disabled={busy || !canSubmit}
                onClick={() => {
                  const form = formRef.current;
                  if (form) {
                    if (!form.reportValidity()) return;
                    form.requestSubmit();
                  }
                }}
              >
                {busy && <Loader2 className="animate-spin" />}
                {submitLabel}
              </Button>
            </div>
          </section>
        </div>
  );
  return (
    <>
      {trigger && <span className="contents" onClick={() => onOpenChange(true)}>{trigger}</span>}
      {open && (presentation === "modal" && typeof document !== "undefined"
        ? createPortal(renderDrawer(), document.body)
        : renderDrawer())}
    </>
  );
}
