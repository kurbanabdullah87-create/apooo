import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatTL } from "@/lib/finance";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { navigateApp } from "@/lib/app-navigation";

type CustomerHit = { id: string; name: string; phone: string | null };
type FinanceHit = { id: string; description: string | null; amount: number; occurred_on: string; customer_id?: string | null; kind?: string };
type RecordHit = { id: string; payload: Record<string, unknown> };
type Results = { customers: CustomerHit[]; transactions: FinanceHit[]; expenses: FinanceHit[]; jobs: RecordHit[]; equipment: RecordHit[] };
const EMPTY: Results = { customers: [], transactions: [], expenses: [], jobs: [], equipment: [] };
type SearchVisibility = Record<keyof Results, boolean>;
const ALL_VISIBLE: SearchVisibility = { customers: true, transactions: true, expenses: true, jobs: true, equipment: true };
const safeTerm = (value: string) => value.replace(/[%,_().*\\"',]/g, " ").replace(/\s+/g, " ").trim().slice(0, 64);

export function GlobalSearch({ open, initialQuery = "", visible = ALL_VISIBLE, onOpenChange, onPick }: { open: boolean; initialQuery?: string; visible?: SearchVisibility; onOpenChange: (open: boolean) => void; onPick: (customerId: string) => void }) {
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
      <SearchResults query={query} recent={recent} visible={visible} onRecent={setQuery} onClearRecent={() => { setRecent([]); try { localStorage.removeItem("saha.search.recent.v1"); } catch { /* Storage may be unavailable. */ } }} onClose={close} onPick={onPick}/>
    </section>
  </div>;
}

function SearchResults({ query, recent, visible, onRecent, onClearRecent, onClose, onPick }: { query: string; recent: string[]; visible: SearchVisibility; onRecent: (value: string) => void; onClearRecent: () => void; onClose: () => void; onPick: (id: string) => void }) {
  const profile = useBusinessProfile();
  const [results, setResults] = useState<Results>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const match = /^(müşteri|musteri|iş|is|ekipman|işlem|gider):\s*/i.exec(query.trim());
  const category = match?.[1]?.toLocaleLowerCase("tr-TR") ?? "müşteri";
  const term = safeTerm(match ? query.trim().slice(match[0].length) : query);
  const allowed = category === "müşteri" || category === "musteri" ? visible.customers : category === "iş" || category === "is" ? visible.jobs :
    category === "ekipman" ? visible.equipment : category === "işlem" ? visible.transactions : visible.expenses;
  useEffect(() => {
    if (!allowed || term.length < 2 || (profile.isUsta && (!profile.activeProfileId || profile.loading))) { setResults(EMPTY); setLoading(false); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setSearchError(false);
      try {
        const pattern = `%${term}%`;
        const customerQuery = supabase.from("customers").select("id,name,phone").ilike("name", pattern).order("name").limit(20);
        let txQuery = supabase.from("transactions").select("id,description,amount,occurred_on,customer_id,kind").ilike("description", pattern).order("occurred_on", { ascending: false }).limit(20);
        let expenseQuery = supabase.from("expenses").select("id,description,amount,occurred_on").ilike("description", pattern).order("occurred_on", { ascending: false }).limit(20);
        let jobQuery = supabase.from("work_records").select("id,payload").eq("kind", "job").filter("payload->>title", "ilike", pattern).order("created_at", { ascending: false }).limit(20);
        let equipmentQuery = supabase.from("work_records").select("id,payload").eq("kind", "equipment").filter("payload->>name", "ilike", pattern).order("created_at", { ascending: false }).limit(20);
        if (profile.isUsta && profile.activeProfileId) {
          txQuery = txQuery.eq("profile_id", profile.activeProfileId);
          expenseQuery = expenseQuery.eq("profile_id", profile.activeProfileId);
          jobQuery = jobQuery.eq("profile_id", profile.activeProfileId);
          equipmentQuery = equipmentQuery.eq("profile_id", profile.activeProfileId);
        }
        const response = category === "müşteri" || category === "musteri" ? await customerQuery.abortSignal(controller.signal)
          : category === "iş" || category === "is" ? await jobQuery.abortSignal(controller.signal)
          : category === "ekipman" ? await equipmentQuery.abortSignal(controller.signal)
          : category === "işlem" ? await txQuery.abortSignal(controller.signal)
          : await expenseQuery.abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (response.error) throw response.error;
        setResults({
          customers: category === "müşteri" || category === "musteri" ? (response.data as CustomerHit[] | null) ?? [] : [],
          transactions: category === "işlem" ? ((response.data as Array<Omit<FinanceHit, "amount"> & { amount: number | string }> | null) ?? []).map((r) => ({ ...r, amount: Number(r.amount) })) : [],
          expenses: category === "gider" ? ((response.data as Array<Omit<FinanceHit, "amount"> & { amount: number | string }> | null) ?? []).map((r) => ({ ...r, amount: Number(r.amount) })) : [],
          jobs: category === "iş" || category === "is" ? (response.data as unknown as RecordHit[] | null) ?? [] : [],
          equipment: category === "ekipman" ? (response.data as unknown as RecordHit[] | null) ?? [] : [],
        });
      } catch (error) {
        if (!controller.signal.aborted) { console.error("Global search failed", error); setResults(EMPTY); setSearchError(true); }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 220);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [term, category, allowed, profile.isUsta, profile.loading, profile.activeProfileId, attempt]);
  const go = (path: string) => { onClose(); navigateApp(path); };
  const section = (title: string, items: React.ReactNode[]) => items.length ? <section className="p-2"><h3 className="px-3 py-1.5 text-xs font-semibold text-muted-foreground">{title}</h3><div className="space-y-1">{items}</div></section> : null;
  const button = (key: string, label: React.ReactNode, action: () => void) => <button type="button" key={key} onClick={action} className="app-search-result flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-left text-sm hover:bg-accent">{label}</button>;
  if (term.length < 2) return <div className="space-y-3 p-4">{recent.length > 0 && <><div className="flex items-center justify-between"><p className="text-xs font-semibold text-muted-foreground">Son aramalar</p><button type="button" onClick={onClearRecent} className="min-h-11 px-2 text-xs text-primary">Temizle</button></div><div className="flex flex-wrap gap-2">{recent.map((item) => <button type="button" key={item} onClick={() => onRecent(item)} className="rounded-full border px-3 py-1.5 text-xs transition hover:-translate-y-px hover:border-primary/50 hover:bg-primary/5">{item}</button>)}</div></>}<p className="py-2 text-center text-sm text-muted-foreground">Aramak için en az 2 karakter yazın.</p></div>;
  if (!allowed) return <p className="p-4 text-sm text-muted-foreground">Bu arama türü hesap bölümünüzde bulunmuyor.</p>;
  if (searchError) return <div role="alert" className="space-y-2 p-4 text-center text-sm"><p>Arama yapılamadı. Bağlantınızı kontrol edin.</p><button type="button" className="rounded-lg border px-4 py-2 text-primary" onClick={() => { setSearchError(false); setAttempt((n) => n + 1); }}>Yeniden dene</button></div>;
  if (loading && !results.customers.length && !results.transactions.length && !results.expenses.length && !results.jobs.length && !results.equipment.length) return <p className="px-3 py-5 text-center text-sm text-muted-foreground">Aranıyor…</p>;
  return <div className="max-h-[min(65dvh,32rem)] overflow-y-auto p-2">
    {!results.customers.length && !results.transactions.length && !results.expenses.length && !results.jobs.length && !results.equipment.length && <div className="px-3 py-5 text-center"><p className="text-sm text-muted-foreground">{loading ? "Aranıyor…" : "Sonuç yok"}</p>{!loading && <button type="button" onClick={() => { onClose(); window.dispatchEvent(new Event("saha-open-quick-add")); }} className="mt-3 rounded-xl border border-primary/30 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5">Yeni kayıt oluştur</button>}</div>}
    {section("Müşteriler", results.customers.map((c) => button(c.id, <>{c.name}<span className="ml-auto text-xs text-muted-foreground">{c.phone}</span></>, () => { onClose(); onPick(c.id); })))}
    {section("İşler", results.jobs.map((r) => button(r.id, <>{String(r.payload.title ?? "İş")}</>, () => go("/isler"))))}
    {section("Ekipman", results.equipment.map((r) => button(r.id, <>{String(r.payload.name ?? "Ekipman")}</>, () => go("/ekipman"))))}
    {section("İşlemler", results.transactions.map((r) => button(r.id, <>{r.description || (r.kind === "debt" ? "Borç" : "Tahsilat")}<span className="num ml-auto">{formatTL(r.amount)}</span></>, () => r.customer_id ? (onClose(), onPick(r.customer_id)) : go("/borc"))))}
    {section("Giderler", results.expenses.map((r) => button(r.id, <>{r.description || formatDate(r.occurred_on)}<span className="num ml-auto">{formatTL(r.amount)}</span></>, () => go("/giderler"))))}
  </div>;
}
