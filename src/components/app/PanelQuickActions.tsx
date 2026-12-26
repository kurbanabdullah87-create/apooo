import { lazy, Suspense, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, HandCoins, Plus, Receipt, Users } from "lucide-react";

const TransactionForm = lazy(() => import("./forms/TransactionForm").then(m => ({ default: m.TransactionForm })));
const ExpenseForm = lazy(() => import("./forms/ExpenseForm").then(m => ({ default: m.ExpenseForm })));

export function PanelQuickActions({ customers, loading }: {
  customers: { id: string; name: string }[];
  loading: boolean;
}) {
  const [action, setAction] = useState<"payment" | "expense" | null>(null);
  const [customerId, setCustomerId] = useState<string>();
  const close = (open: boolean) => { if (!open) { setAction(null); setCustomerId(undefined); } };
  return (
    <section className="panel-quick-actions" aria-label="Para ve müşteri hızlı eylemleri">
      <button type="button" className="col-span-full flex min-h-12 items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 font-semibold text-primary" onClick={() => window.dispatchEvent(new Event("saha-open-quick-add"))}><Plus className="size-5"/>Hızlı işlem ekle</button>
      <div className="panel-action-card">
        <h2>Para kısayolları</h2>
        <div className="panel-money-actions">
          <button type="button" onClick={() => setAction("payment")}><HandCoins aria-hidden="true"/><span>Tahsilat al</span></button>
          <button type="button" onClick={() => setAction("expense")}><Receipt aria-hidden="true"/><span>Gider ekle</span></button>
        </div>
      </div>
      <div className="panel-action-card">
        <h2><Users aria-hidden="true"/> Müşteriler</h2>
        {loading ? <p>Yükleniyor…</p> : customers.length ? (
          <div className="panel-customer-list">
            {customers.slice(0, 3).map(customer => (
              <div key={customer.id} className="panel-customer-row">
                <Link to="/cari/$id" params={{ id: customer.id }}>{customer.name} <ArrowUpRight aria-hidden="true"/></Link>
                <button type="button" aria-label={customer.name + " için tahsilat al"} onClick={() => { setCustomerId(customer.id); setAction("payment"); }}><ArrowDownLeft aria-hidden="true"/> Tahsilat</button>
              </div>
            ))}
          </div>
        ) : <p>Henüz müşteri kaydı yok.</p>}
        <Link className="panel-customer-link" to="/cari">Tüm müşteriler <ArrowUpRight aria-hidden="true"/></Link>
      </div>
      <Suspense fallback={null}>
        {action === "payment" && <TransactionForm open onOpenChange={close} defaultKind="payment" {...(customerId ? { customerId } : {})}/>}
        {action === "expense" && <ExpenseForm open onOpenChange={close}/>}
      </Suspense>
    </section>
  );
}
