import { useEffect, useState } from "react";
import { UserPlus, Receipt, HandCoins } from "lucide-react";
import { CustomerForm } from "./forms/CustomerForm";
import { ExpenseForm } from "./forms/ExpenseForm";
import { TransactionForm } from "./forms/TransactionForm";

type Kind = null | "customer" | "expense" | "tx";

export function QuickAdd({
  open,
  onOpenChange,
  initialKind = null,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialKind?: Kind;
}) {
  const [kind, setKind] = useState<Kind>(null);
  const activeKind = open ? initialKind ?? kind : null;
  useEffect(() => {
    if (!open || activeKind !== null) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setKind(null); onOpenChange(false); }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [activeKind, onOpenChange, open]);
  const items = [
    { k: "tx" as const, label: "Borç / Tahsilat", icon: HandCoins },
    { k: "customer" as const, label: "Yeni müşteri", icon: UserPlus },
    { k: "expense" as const, label: "Gider ekle", icon: Receipt },
  ];
  return (
    <>
      {open && activeKind === null && <div className="app-dialog-backdrop fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-3 sm:items-center" onMouseDown={(event) => {
        if (event.target === event.currentTarget) { setKind(null); onOpenChange(false); }
      }}>
        <section role="dialog" aria-modal="true" aria-label="Hızlı ekle" className="app-dialog-panel w-full max-w-lg rounded-3xl border bg-background p-4 text-foreground shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
          <header className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Hızlı ekle</h2>
            <button type="button" aria-label="Kapat" onClick={() => { setKind(null); onOpenChange(false); }} className="grid size-10 place-items-center rounded-xl text-xl text-muted-foreground hover:bg-accent">×</button>
          </header>
          <div className="grid grid-cols-3 gap-3 pb-3">
            {items.map((i) => <button type="button" key={i.k} onClick={() => setKind(i.k)} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-secondary p-4 text-sm font-medium active:scale-95">
              <i.icon className="size-6 text-primary" />{i.label}
            </button>)}
          </div>
        </section>
      </div>}
      {open && activeKind === "customer" && (
        <CustomerForm
          open={open}
          onOpenChange={(next) => {
            if (!next) {
              setKind(null);
              onOpenChange(false);
            }
          }}
        />
      )}
      {open && activeKind === "expense" && (
        <ExpenseForm
          open={open}
          onOpenChange={(next) => {
            if (!next) {
              setKind(null);
              onOpenChange(false);
            }
          }}
        />
      )}
      {open && activeKind === "tx" && (
        <TransactionForm
          open={open}
          onOpenChange={(next) => {
            if (!next) {
              setKind(null);
              onOpenChange(false);
            }
          }}
        />
      )}
    </>
  );
}
