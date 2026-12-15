import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatTL } from "@/lib/finance";
import { useBusinessProfile } from "@/lib/work-profile-context";

type CustomerHit = { id: string; name: string; phone: string | null };
type FinanceHit = { id: string; description: string | null; amount: number; occurred_on: string; customer_id?: string | null; kind?: string };
type RecordHit = { id: string; payload: Record<string, unknown> };
type Results = { customers: CustomerHit[]; transactions: FinanceHit[]; expenses: FinanceHit[]; jobs: RecordHit[]; equipment: RecordHit[] };
const EMPTY: Results = { customers: [], transactions: [], expenses: [], jobs: [], equipment: [] };
const safeTerm = (value: string) => value.replace(/[%,_()\\"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

export function GlobalSearch({ open, initialQuery = "", onOpenChange, onPick }: { open: boolean; initialQuery?: string; onOpenChange: (open: boolean) => void; onPick: (customerId: string) => void }) {
  const [query, setQuery] = useState(initialQuery);
  useEffect(() => { if (open) setQuery(initialQuery); }, [open, initialQuery]);
  useEffect(() => {
    if (!open) return;
    const esc = (event: KeyboardEvent) => { if (event.key === "Escape") onOpenChange(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onOpenChange]);
  if (!open) return null;
  const close = () => onOpenChange(false);
  return <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 p-3 pt-[12dvh] sm:p-6 sm:pt-[15dvh]" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
    <section role="dialog" aria-modal="true" aria-label="Uygulama genelinde ara" className="w-full max-w-xl overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
      <div className="flex h-12 items-center gap-3 border-b px-4"><Search className="size-4 shrink-0 text-muted-foreground"/><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ara… müşteri, iş, ekipman, tutar" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"/><button type="button" onClick={close} aria-label="Aramayı kapat" className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"><X className="size-4"/></button></div>
      <SearchResults query={query} onClose={close} onPick={onPick}/>
    </section>
  </div>;
}

function SearchResults({ query, onClose, onPick }: { query: string; onClose: () => void; onPick: (id: string) => void }) {
  const profile = useBusinessProfile();
  const [results, setResults] = useState<Results>(EMPTY);
  const [loading, setLoading] = useState(false);
  const term = safeTerm(query);
  useEffect(() => {
    if (term.length < 2 || (profile.isUsta && (!profile.activeProfileId || profile.loading))) { setResults(EMPTY); setLoading(false); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const pattern = `%${term}%`;
      const scoped = <T,>(q: T): T => q;
      try {
        let tx = supabase.from("transactions").select("id,description,amount,occurred_on,customer_id,kind").ilike("description", pattern).order("occurred_on", { ascending: false }).limit(20);
        let expenses = supabase.from("expenses").select("id,description,amount,occurred_on").ilike("description", pattern).order("occurred_on", { ascending: false }).limit(20);
        let jobs = supabase.from("work_records").select("id,payload").eq("kind", "job").filter("payload->>title", "ilike", pattern).order("created_at", { ascending: false }).limit(20);
        let equipment = supabase.from("work_records").select("id,payload").eq("kind", "equipment").filter("payload->>name", "ilike", pattern).order("created_at", { ascending: false }).limit(20);
        if (profile.isUsta && profile.activeProfileId) {
          tx = tx.eq("profile_id", profile.activeProfileId);
          expenses = expenses.eq("profile_id", profile.activeProfileId);
          jobs = jobs.eq("profile_id", profile.activeProfileId);
          equipment = equipment.eq("profile_id", profile.activeProfileId);
        }
        const [customers, transactions, expenseRows, jobRows, equipmentRows] = await Promise.all([
          supabase.from("customers").select("id,name,phone").ilike("name", pattern).order("name").limit(20).abortSignal(controller.signal),
          scoped(tx).abortSignal(controller.signal), scoped(expenses).abortSignal(controller.signal),
          scoped(jobs).abortSignal(controller.signal), scoped(equipment).abortSignal(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        const error = customers.error || transactions.error || expenseRows.error || jobRows.error || equipmentRows.error;
        if (error) throw error;
        setResults({ customers: customers.data ?? [], transactions: (transactions.data ?? []).map((r) => ({ ...r, amount: Number(r.amount) })), expenses: (expenseRows.data ?? []).map((r) => ({ ...r, amount: Number(r.amount) })), jobs: (jobRows.data ?? []) as RecordHit[], equipment: (equipmentRows.data ?? []) as RecordHit[] });
      } catch (error) {
        if (!controller.signal.aborted) { console.error("Global search failed", error); setResults(EMPTY); }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 220);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [term, profile.isUsta, profile.loading, profile.activeProfileId]);
  const go = (path: string) => { onClose(); window.location.assign(path); };
  const section = (title: string, items: React.ReactNode) => items ? <section className="p-2"><h3 className="px-3 py-1.5 text-xs font-semibold text-muted-foreground">{title}</h3><div className="space-y-1">{items}</div></section> : null;
  const button = (key: string, label: React.ReactNode, action: () => void) => <button type="button" key={key} onClick={action} className="flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-left text-sm hover:bg-accent">{label}</button>;
  if (term.length < 2) return <p className="px-3 py-5 text-center text-sm text-muted-foreground">Aramak için en az 2 karakter yazın.</p>;
  if (loading && !results.customers.length && !results.transactions.length && !results.expenses.length && !results.jobs.length && !results.equipment.length) return <p className="px-3 py-5 text-center text-sm text-muted-foreground">Aranıyor…</p>;
  return <div className="max-h-[min(65dvh,32rem)] overflow-y-auto p-2">
    {!results.customers.length && !results.transactions.length && !results.expenses.length && !results.jobs.length && !results.equipment.length && <p className="px-3 py-5 text-center text-sm text-muted-foreground">{loading ? "Aranıyor…" : "Sonuç yok"}</p>}
    {section("Müşteriler", results.customers.map((c) => button(c.id, <>{c.name}<span className="ml-auto text-xs text-muted-foreground">{c.phone}</span></>, () => { onClose(); onPick(c.id); })))}
    {section("İşler", results.jobs.map((r) => button(r.id, <>{String(r.payload.title ?? "İş")}</>, () => go("/isler"))))}
    {section("Ekipman", results.equipment.map((r) => button(r.id, <>{String(r.payload.name ?? "Ekipman")}</>, () => go("/ekipman"))))}
    {section("İşlemler", results.transactions.map((r) => button(r.id, <>{r.description || (r.kind === "debt" ? "Borç" : "Tahsilat")}<span className="num ml-auto">{formatTL(r.amount)}</span></>, () => r.customer_id ? (onClose(), onPick(r.customer_id)) : go("/borc"))))}
    {section("Giderler", results.expenses.map((r) => button(r.id, <>{r.description || formatDate(r.occurred_on)}<span className="num ml-auto">{formatTL(r.amount)}</span></>, () => go("/giderler"))))}
  </div>;
}
