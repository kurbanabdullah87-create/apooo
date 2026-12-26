import { SearchHighlight } from "@/components/app/SearchHighlight";
import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatTL } from "@/lib/finance";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { navigateApp } from "@/lib/app-navigation";
import { searchAmount } from "@/lib/business-insights";

type CustomerHit = { id: string; name: string; phone: string | null };
type FinanceHit = { id: string; description: string | null; amount: number; occurred_on: string; customer_id?: string | null; kind?: string };
type RecordHit = { id: string; payload: Record<string, unknown> };
type Results = { customers: CustomerHit[]; transactions: FinanceHit[]; expenses: FinanceHit[]; jobs: RecordHit[]; equipment: RecordHit[]; offers: RecordHit[] };
const EMPTY: Results = { customers: [], transactions: [], expenses: [], jobs: [], equipment: [], offers: [] };
const safeTerm = (value: string) => value.replace(/[%,_().*\\"',]/g, " ").replace(/\s+/g, " ").trim().slice(0, 64);

export function GlobalSearch({ open, initialQuery = "", onOpenChange, onPick }: { open: boolean; initialQuery?: string; onOpenChange: (open: boolean) => void; onPick: (customerId: string) => void }) {
  const [query, setQuery] = useState(initialQuery);
  const [recent, setRecent] = useState<string[]>(() => { try { const value: unknown = JSON.parse(localStorage.getItem("saha.search.recent.v1") || "[]"); return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 5) : []; } catch { return []; } });
  useEffect(() => { if (open) setQuery(initialQuery); }, [open, initialQuery]);
  if (!open) return null;
  const close = () => {
    const value = query.trim();
    if (value.length >= 2) {
      const next = [value, ...recent.filter((item) => item !== value)].slice(0, 5);
      setRecent(next);
      try { localStorage.setItem("saha.search.recent.v1", JSON.stringify(next)); } catch { /* Search history is optional and stays on this device. */ }
    }
    onOpenChange(false);
  };
  return <div className="app-dialog-backdrop fixed inset-0 z-[100] flex items-start justify-center bg-black/60 p-3 pt-[12dvh] sm:p-6 sm:pt-[15dvh]" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
    <section role="dialog" aria-modal="true" aria-label="Uygulama genelinde ara" className="app-dialog-panel app-search-panel w-full max-w-xl overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
      <div className="flex h-12 items-center gap-3 border-b px-4"><Search className="size-4 shrink-0 text-muted-foreground"/><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Müşteri adı · iş:montaj · gider:yemek · ekipman:tırpan" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"/><button type="button" onClick={close} aria-label="Aramayı kapat" className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"><X className="size-4"/></button></div>
      <SearchResults query={query} recent={recent} onRecent={setQuery} onClose={close} onPick={onPick}/>
    </section>
  </div>;
}

function SearchResults({ query, recent, onRecent, onClose, onPick }: { query: string; recent: string[]; onRecent: (value: string) => void; onClose: () => void; onPick: (id: string) => void }) {
  const profile = useBusinessProfile();
  const [results, setResults] = useState<Results>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const match = /^(müşteri|musteri|iş|is|teklif|ekipman|işlem|gider):\s*/i.exec(query.trim());
  const category = match?.[1]?.toLocaleLowerCase("tr-TR") ?? "genel";
  const rawTerm = match ? query.trim().slice(match[0].length) : query;
  const term = safeTerm(rawTerm);
  useEffect(() => {
    if (term.length < 2 || (profile.isUsta && (!profile.activeProfileId || profile.loading))) { setResults(EMPTY); setLoading(false); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      try {
        const pattern = `%${term}%`;
        const customerQuery = supabase.from("customers").select("id,name,phone").ilike("name", pattern).order("name").limit(20);
        const amount = searchAmount(rawTerm);
        let txQuery = supabase.from("transactions").select("id,description,amount,occurred_on,customer_id,kind");
        let expenseQuery = supabase.from("expenses").select("id,description,amount,occurred_on");
        txQuery = (amount === null ? txQuery.ilike("description", pattern) : txQuery.eq("amount", amount)).order("occurred_on", { ascending: false }).limit(20);
        expenseQuery = (amount === null ? expenseQuery.ilike("description", pattern) : expenseQuery.eq("amount", amount)).order("occurred_on", { ascending: false }).limit(20);
        let jobQuery = supabase.from("work_records").select("id,payload").eq("kind", "job").filter("payload->>title", "ilike", pattern).order("created_at", { ascending: false }).limit(20);
        let equipmentQuery = supabase.from("work_records").select("id,payload").eq("kind", "equipment").filter("payload->>name", "ilike", pattern).order("created_at", { ascending: false }).limit(20);
        let offerQuery = supabase.from("work_records").select("id,payload").eq("kind", "offer").filter("payload->>title", "ilike", pattern).order("created_at", { ascending: false }).limit(20);
        if (profile.isUsta && profile.activeProfileId) {
          txQuery = txQuery.eq("profile_id", profile.activeProfileId);
          expenseQuery = expenseQuery.eq("profile_id", profile.activeProfileId);
          jobQuery = jobQuery.eq("profile_id", profile.activeProfileId);
          equipmentQuery = equipmentQuery.eq("profile_id", profile.activeProfileId);
          offerQuery = offerQuery.eq("profile_id", profile.activeProfileId);
        }
        if (category === "genel") {
          const [customers, jobs, offers, transactions, expenses] = await Promise.all([customerQuery.abortSignal(controller.signal), jobQuery.abortSignal(controller.signal), offerQuery.abortSignal(controller.signal), txQuery.abortSignal(controller.signal), expenseQuery.abortSignal(controller.signal)]);
          if (controller.signal.aborted) return;
          if (customers.error || jobs.error || offers.error || transactions.error || expenses.error) throw customers.error || jobs.error || offers.error || transactions.error || expenses.error;
          setResults({ ...EMPTY, customers: customers.data ?? [], jobs: (jobs.data as unknown as RecordHit[]) ?? [], offers: (offers.data as unknown as RecordHit[]) ?? [], transactions: (transactions.data ?? []).map(row => ({ ...row, amount: Number(row.amount) })), expenses: (expenses.data ?? []).map(row => ({ ...row, amount: Number(row.amount) })) });
          return;
        }
        if (category === "teklif") {
          const offers = await offerQuery.abortSignal(controller.signal);
          if (controller.signal.aborted) return;
          if (offers.error) throw offers.error;
          setResults({ ...EMPTY, offers: (offers.data as unknown as RecordHit[]) ?? [] });
          return;
        }
        const response = category === "müşteri" || category === "musteri" ? await customerQuery.abortSignal(controller.signal)
          : category === "iş" || category === "is" ? await jobQuery.abortSignal(controller.signal)
          : category === "ekipman" ? await equipmentQuery.abortSignal(controller.signal)
          : category === "işlem" ? await txQuery.abortSignal(controller.signal)
          : await expenseQuery.abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (response.error) throw response.error;
        setResults({
          ...EMPTY,
          customers: category === "müşteri" || category === "musteri" ? (response.data as CustomerHit[] | null) ?? [] : [],
          transactions: category === "işlem" ? ((response.data as Array<Omit<FinanceHit, "amount"> & { amount: number | string }> | null) ?? []).map((r) => ({ ...r, amount: Number(r.amount) })) : [],
          expenses: category === "gider" ? ((response.data as Array<Omit<FinanceHit, "amount"> & { amount: number | string }> | null) ?? []).map((r) => ({ ...r, amount: Number(r.amount) })) : [],
          jobs: category === "iş" || category === "is" ? (response.data as unknown as RecordHit[] | null) ?? [] : [],
          equipment: category === "ekipman" ? (response.data as unknown as RecordHit[] | null) ?? [] : [],
        });
      } catch (error) {
        if (!controller.signal.aborted) { console.error("Global search failed", error); setResults(EMPTY); setFailed(true); }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [term, rawTerm, category, profile.isUsta, profile.loading, profile.activeProfileId]);
  const go = (path: string) => { onClose(); navigateApp(path); };
  const section = (title: string, items: React.ReactNode) => items ? <section className="p-2"><h3 className="px-3 py-1.5 text-xs font-semibold text-muted-foreground">{title}</h3><div className="space-y-1">{items}</div></section> : null;
  const button = (key: string, label: React.ReactNode, action: () => void) => <button type="button" key={key} onClick={action} className="app-search-result flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-left text-sm hover:bg-accent">{label}</button>;
  if (term.length < 2) return <div className="space-y-3 p-4">{recent.length > 0 && <><p className="text-xs font-semibold text-muted-foreground">Son aramalar</p><div className="flex flex-wrap gap-2">{recent.map((item) => <button type="button" key={item} onClick={() => onRecent(item)} className="rounded-full border px-3 py-1.5 text-xs transition hover:-translate-y-px hover:border-primary/50 hover:bg-primary/5">{item}</button>)}</div></>}<p className="py-2 text-center text-sm text-muted-foreground">Aramak için en az 2 karakter yazın.</p></div>;
  if (loading && !results.customers.length && !results.transactions.length && !results.expenses.length && !results.jobs.length && !results.equipment.length && !results.offers.length) return <p className="px-3 py-5 text-center text-sm text-muted-foreground">Aranıyor…</p>;
  if (failed) return <p role="alert" className="px-3 py-5 text-center text-sm text-destructive">Arama yapılamadı. Bağlantınızı kontrol edip tekrar arayın.</p>;
  return <div className="max-h-[min(65dvh,32rem)] overflow-y-auto p-2">
    {!results.customers.length && !results.transactions.length && !results.expenses.length && !results.jobs.length && !results.equipment.length && !results.offers.length && <div className="px-3 py-5 text-center"><p className="text-sm text-muted-foreground">{loading ? "Aranıyor…" : "Sonuç yok"}</p>{!loading && <button type="button" onClick={() => { onClose(); window.dispatchEvent(new Event("saha-open-quick-add")); }} className="mt-3 rounded-xl border border-primary/30 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5">Yeni kayıt oluştur</button>}</div>}
    {section("Müşteriler", results.customers.map((c) => button(c.id, <><SearchHighlight text={c.name} term={term} /><span className="ml-auto text-xs text-muted-foreground">{c.phone}</span></>, () => { onClose(); onPick(c.id); })))}
    {section("Teklifler", results.offers.map((r) => button(r.id, <SearchHighlight text={String(r.payload.title ?? "Teklif")} term={term} />, () => go("/teklif"))))}
    {section("İşler", results.jobs.map((r) => button(r.id, <SearchHighlight text={String(r.payload.title ?? "İş")} term={term} />, () => go("/isler?job=" + encodeURIComponent(r.id)))))}
    {section("Ekipman", results.equipment.map((r) => button(r.id, <SearchHighlight text={String(r.payload.name ?? "Ekipman")} term={term} />, () => go("/ekipman"))))}
    {section("İşlemler", results.transactions.map((r) => button(r.id, <><SearchHighlight text={r.description || (r.kind === "debt" ? "Borç" : "Tahsilat")} term={term} /><span className="num ml-auto">{formatTL(r.amount)}</span></>, () => r.customer_id ? (onClose(), onPick(r.customer_id)) : go("/borc"))))}
    {section("Giderler", results.expenses.map((r) => button(r.id, <><SearchHighlight text={r.description || formatDate(r.occurred_on)} term={term} /><span className="num ml-auto">{formatTL(r.amount)}</span></>, () => go("/giderler"))))}
  </div>;
}
