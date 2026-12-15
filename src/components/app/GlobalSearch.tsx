import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { canUseExpenseCategory, EXPENSE_LABELS, formatDate, formatTL, type ExpenseCategory } from "@/lib/finance";
import { useRecords } from "@/lib/work";
import { useMe } from "@/hooks/use-me";

const MAX_SEARCH_RESULTS_PER_SECTION = 20;
function firstMatches<T>(rows: T[], predicate: (row: T) => boolean): T[] {
  const result: T[] = [];
  for (const row of rows) {
    if (predicate(row)) result.push(row);
    if (result.length >= MAX_SEARCH_RESULTS_PER_SECTION) break;
  }
  return result;
}

export function GlobalSearch({ open, initialQuery = "", onOpenChange, onPick }: { open: boolean; initialQuery?: string; onOpenChange: (open: boolean) => void; onPick: (customerId: string) => void }) {
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => { if (open) { setQuery(initialQuery); setDebouncedQuery(initialQuery); } }, [open, initialQuery]);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 140);
    return () => window.clearTimeout(timer);
  }, [query]);
  const needle = debouncedQuery.trim().toLocaleLowerCase("tr-TR");
  const operator = /^(müşteri|musteri|durum|tutar|tarih|iş|is|ekipman):/i.exec(needle)?.[1]?.toLocaleLowerCase("tr-TR");
  const value = operator ? needle.slice(needle.indexOf(":") + 1).trim() : needle;
  // Opening the palette must stay immediate. Fetching five complete record sets
  // on an empty query can monopolize the browser main thread for large accounts.
  const searching = open && value.length >= 2;
  const customers = useCustomers(searching); const txs = useTransactions(searching); const expenses = useExpenses(searching);
  const me = useMe();
  const jobs = useRecords("job", searching); const equipment = useRecords("equipment", searching);
  const nameOf = useCallback((id: string) => customers.data?.find((customer) => customer.id === id)?.name ?? "", [customers.data]);
  const matches = useCallback((text: unknown) => String(text ?? "").toLocaleLowerCase("tr-TR").includes(value), [value]);
  const canUseCategory = useCallback((category: ExpenseCategory) => canUseExpenseCategory(category, me.data?.canUseFeature ?? (() => true)), [me.data]);
  const amountPredicate = useCallback((amount: number) => {
    const m = /^(>=|<=|>|<|=)?\s*(\d+(?:[.,]\d+)?)$/.exec(value);
    if (!m) return matches(amount);
    const n = Number(m[2]?.replace(",", "."));
    return m[1] === ">" ? amount > n : m[1] === ">=" ? amount >= n : m[1] === "<" ? amount < n : m[1] === "<=" ? amount <= n : m[1] === "=" ? amount === n : amount === n;
  }, [matches, value]);
  const datePredicate = useCallback((date: string) => {
    if (value === "bugün" || value === "bugun") return date.slice(0, 10) === new Date().toLocaleDateString("sv-SE");
    if (["bu-hafta", "hafta"].includes(value)) { const today = new Date(); const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7)); return date.slice(0, 10) >= monday.toLocaleDateString("sv-SE") && date.slice(0, 10) <= today.toLocaleDateString("sv-SE"); }
    return matches(date);
  }, [matches, value]);
  const filteredCustomers = useMemo(() => !searching ? [] : firstMatches(customers.data ?? [], (customer) => {
    const text = `${customer.name} ${customer.phone ?? ""} ${customer.address ?? ""} ${customer.notes ?? ""}`;
    return operator === "müşteri" || operator === "musteri" ? matches(text) : !operator && matches(text);
  }), [searching, customers.data, matches, operator]);
  const filteredJobs = useMemo(() => !searching ? [] : firstMatches(jobs.data ?? [], (job) => {
    if (operator === "durum") return String(job.payload.status ?? "Bekliyor").toLocaleLowerCase("tr-TR").includes(value) || (value === "bekliyor" && (job.payload.status === "Bekliyor" || !job.payload.status));
    if (operator === "tarih") return datePredicate(String(job.payload.date ?? ""));
    if (operator === "iş" || operator === "is") return matches(`${job.payload.title} ${job.payload.notes}`);
    if (operator) return false;
    return matches(`${job.payload.title} ${job.payload.notes} ${job.payload.date} ${nameOf(String(job.payload.customer_id ?? ""))}`);
  }), [searching, jobs.data, datePredicate, matches, nameOf, operator, value]);
  const filteredEquipment = useMemo(() => !searching ? [] : firstMatches(equipment.data ?? [], (row) => (operator === "ekipman" || !operator) && matches(`${row.payload.name} ${row.payload.code}`)), [searching, equipment.data, matches, operator]);
  const filteredTxs = useMemo(() => !searching ? [] : firstMatches(txs.data ?? [], (transaction) => {
    if (operator === "tutar") return amountPredicate(transaction.amount);
    if (operator === "tarih") return datePredicate(transaction.occurred_on);
    if (operator) return false;
    return matches(`${nameOf(transaction.customer_id)} ${transaction.description ?? ""} ${transaction.amount} ${transaction.occurred_on}`);
  }), [searching, txs.data, amountPredicate, datePredicate, matches, nameOf, operator]);
  const filteredExpenses = useMemo(() => !searching ? [] : firstMatches(expenses.data ?? [], (expense) => {
    if (operator === "tutar") return amountPredicate(expense.amount);
    if (operator === "tarih") return datePredicate(expense.occurred_on);
    if (operator) return false;
    return matches(`${canUseCategory(expense.category) ? EXPENSE_LABELS[expense.category] : ""} ${expense.description ?? ""} ${expense.amount} ${expense.occurred_on}`);
  }), [searching, amountPredicate, canUseCategory, datePredicate, expenses.data, matches, operator]);

  const pick = (id: string) => { onOpenChange(false); onPick(id); };
  const go = (path: string) => { onOpenChange(false); window.location.assign(path); };
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onOpenChange(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, onOpenChange]);
  if (!open) return null;
  const section = (title: string, children: React.ReactNode) => children ? <section className="p-2"><h3 className="px-3 py-1.5 text-xs font-semibold text-muted-foreground">{title}</h3><div className="space-y-1">{children}</div></section> : null;
  const resultButton = (key: string, label: React.ReactNode, action: () => void) => <button type="button" key={key} onClick={action} className="flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{label}</button>;
  return <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 p-3 pt-[12dvh] sm:p-6 sm:pt-[15dvh]" onMouseDown={(event) => { if (event.target === event.currentTarget) onOpenChange(false); }}>
    <section role="dialog" aria-modal="true" aria-label="Uygulama genelinde ara" className="w-full max-w-xl overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
      <div className="flex h-12 items-center gap-3 border-b px-4"><Search className="size-4 shrink-0 text-muted-foreground"/><input ref={inputRef} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ara… müşteri:Ahmet · tutar:>1000 · tarih:bu-hafta" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"/><button type="button" onClick={() => onOpenChange(false)} aria-label="Aramayı kapat" className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"><X className="size-4"/></button></div>
      <div className="max-h-[min(65dvh,32rem)] overflow-y-auto p-2">
        {!searching && <p className="px-3 py-5 text-center text-sm text-muted-foreground">Aramak için en az 2 karakter yazın. Operatörler için ? yazın.</p>}
        {searching && !filteredJobs.length && !filteredEquipment.length && !filteredCustomers.length && !filteredTxs.length && !filteredExpenses.length && <p className="px-3 py-5 text-center text-sm text-muted-foreground">Sonuç yok</p>}
        {needle === "?" && <p className="px-3 py-2 text-xs leading-6 text-muted-foreground">Operatörler: müşteri:Ahmet · tutar:&gt;1000 · tarih:bugün / bu-hafta · durum:bekliyor · iş:montaj · ekipman:tırpan</p>}
        {section("İşler", filteredJobs.map((job) => resultButton(job.id, <>{job.payload.title}<span className="ml-auto text-xs text-muted-foreground">{String(job.payload.status ?? "Bekliyor")} · {String(job.payload.date ?? "")}</span></>, () => go("/isler"))))}
        {section("Ekipman", filteredEquipment.map((row) => resultButton(row.id, <>{String(row.payload.name)}<span className="ml-auto text-xs text-muted-foreground">{String(row.payload.code ?? "")}</span></>, () => go("/ekipman"))))}
        {section("Müşteriler", filteredCustomers.map((customer) => resultButton(customer.id, <>{customer.name}<span className="ml-auto text-xs text-muted-foreground">{customer.phone}</span></>, () => pick(customer.id))))}
        {section("İşlemler", filteredTxs.map((transaction) => resultButton(transaction.id, <>{nameOf(transaction.customer_id)} · {transaction.description || (transaction.kind === "debt" ? "Borç" : "Tahsilat")}<span className="num ml-auto text-xs">{formatTL(transaction.amount)}</span></>, () => transaction.customer_id ? pick(transaction.customer_id) : go("/borc"))))}
        {section("Giderler", filteredExpenses.map((expense) => resultButton(expense.id, <>{canUseCategory(expense.category) ? EXPENSE_LABELS[expense.category] : "Premium kategorisi"} · {expense.description || formatDate(expense.occurred_on)}<span className="num ml-auto text-xs">{formatTL(expense.amount)}</span></>, () => go("/giderler"))))}
      </div>
    </section>
  </div>;
}
