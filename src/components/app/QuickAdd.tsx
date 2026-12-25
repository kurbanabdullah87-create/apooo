import { useEffect, useState } from "react";
import { HardHat, Receipt, HandCoins, CalendarDays, UserPlus } from "lucide-react";
import { navigateApp } from "@/lib/app-navigation";
import { CustomerForm } from "./forms/CustomerForm";
import { ExpenseForm } from "./forms/ExpenseForm";
import { TransactionForm } from "./forms/TransactionForm";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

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
  useEffect(() => { if (!open) setKind(null); }, [open]);
  const activeKind = open ? initialKind ?? kind : null;
  const items = [
    { k: "tx" as const, label: "Tahsilat / Gelir", icon: HandCoins },
    { k: "expense" as const, label: "Gider", icon: Receipt },
    { k: "customer" as const, label: "Yeni müşteri", icon: UserPlus },
  ];
  return (
    <>
      <Dialog open={open && activeKind === null} onOpenChange={(next) => { if (!next) { setKind(null); onOpenChange(false); } }}>
        <DialogContent className="max-w-lg rounded-3xl p-4 text-foreground" aria-describedby={undefined}>
          <DialogHeader className="mb-2"><DialogTitle>Hızlı ekle</DialogTitle></DialogHeader>
          <div className="grid gap-2 pb-3">
            {items.map((i) => <button type="button" key={i.k} onClick={() => setKind(i.k)} className="flex min-h-14 items-center gap-3 rounded-xl border bg-card px-4 text-base font-medium">
              <i.icon className="size-6 text-primary" />{i.label}
            </button>)}
            <button type="button" className="flex min-h-14 items-center gap-3 rounded-xl border bg-card px-4 text-base font-medium" onClick={() => {
              setKind(null); onOpenChange(false); window.dispatchEvent(new Event("saha-request-job-form"));
            }}><HardHat className="size-6 text-primary"/>Yeni iş</button>
            <button type="button" className="flex min-h-14 items-center gap-3 rounded-xl border bg-card px-4 text-base font-medium" onClick={() => {
              setKind(null); onOpenChange(false);
              if (window.location.pathname === "/yevmiye") { window.dispatchEvent(new Event("saha-open-payroll-form")); return; }
              try { sessionStorage.setItem("saha.openPayrollForm", "1"); } catch { /* Navigation still works. */ }
              navigateApp("/yevmiye");
            }}><CalendarDays className="size-6 text-primary"/>Yevmiye</button>
          </div>
        </DialogContent>
      </Dialog>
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
          defaultKind="payment"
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
