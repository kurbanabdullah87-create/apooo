import { useCallback, useEffect, useMemo, useState } from "react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { canUseExpenseCategory, EXPENSE_LABELS, formatDate, formatTL, type ExpenseCategory } from "@/lib/finance";
import { useNavigate } from "@tanstack/react-router";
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
  const customers = useCustomers(open); const txs = useTransactions(open); const expenses = useExpenses(open);
  const me = useMe();
  const jobs = useRecords("job", open); const equipment = useRecords("equipment", open); const navigate = useNavigate();
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  useEffect(() => { if (open) { setQuery(initialQuery); setDebouncedQuery(initialQuery); } }, [open, initialQuery]);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 140);
    return () => window.clearTimeout(timer);
  }, [query]);
  const needle = debouncedQuery.trim().toLocaleLowerCase("tr-TR");
  const nameOf = useCallback((id: string) => customers.data?.find((customer) => customer.id === id)?.name ?? "", [customers.data]);
  const operator = /^(müşteri|musteri|durum|tutar|tarih|iş|is|ekipman):/i.exec(needle)?.[1]?.toLocaleLowerCase("tr-TR");
  const value = operator ? needle.slice(needle.indexOf(":") + 1).trim() : needle;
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
  const filteredCustomers = useMemo(() => !open ? [] : firstMatches(customers.data ?? [], (customer) => {
    const text = `${customer.name} ${customer.phone ?? ""} ${customer.address ?? ""} ${customer.notes ?? ""}`;
    return operator === "müşteri" || operator === "musteri" ? matches(text) : !operator && matches(text);
  }), [open, customers.data, matches, operator]);
  const filteredJobs = useMemo(() => !open ? [] : firstMatches(jobs.data ?? [], (job) => {
    if (operator === "durum") return String(job.payload.status ?? "Bekliyor").toLocaleLowerCase("tr-TR").includes(value) || (value === "bekliyor" && (job.payload.status === "Bekliyor" || !job.payload.status));
    if (operator === "tarih") return datePredicate(String(job.payload.date ?? ""));
    if (operator === "iş" || operator === "is") return matches(`${job.payload.title} ${job.payload.notes}`);
    if (operator) return false;
    return matches(`${job.payload.title} ${job.payload.notes} ${job.payload.date} ${nameOf(String(job.payload.customer_id ?? ""))}`);
  }), [open, jobs.data, datePredicate, matches, nameOf, operator, value]);
  const filteredEquipment = useMemo(() => !open ? [] : firstMatches(equipment.data ?? [], (row) => (operator === "ekipman" || !operator) && matches(`${row.payload.name} ${row.payload.code}`)), [open, equipment.data, matches, operator]);
  const filteredTxs = useMemo(() => !open ? [] : firstMatches(txs.data ?? [], (transaction) => {
    if (operator === "tutar") return amountPredicate(transaction.amount);
    if (operator === "tarih") return datePredicate(transaction.occurred_on);
    if (operator) return false;
    return matches(`${nameOf(transaction.customer_id)} ${transaction.description ?? ""} ${transaction.amount} ${transaction.occurred_on}`);
  }), [open, txs.data, amountPredicate, datePredicate, matches, nameOf, operator]);
  const filteredExpenses = useMemo(() => !open ? [] : firstMatches(expenses.data ?? [], (expense) => {
    if (operator === "tutar") return amountPredicate(expense.amount);
    if (operator === "tarih") return datePredicate(expense.occurred_on);
    if (operator) return false;
    return matches(`${canUseCategory(expense.category) ? EXPENSE_LABELS[expense.category] : ""} ${expense.description ?? ""} ${expense.amount} ${expense.occurred_on}`);
  }), [open, amountPredicate, canUseCategory, datePredicate, expenses.data, matches, operator]);

  const pick = (id: string) => { onOpenChange(false); onPick(id); };
  return <CommandDialog open={open} onOpenChange={onOpenChange} shouldFilter={false}>
    <CommandInput placeholder="Ara…  müşteri:Ahmet · tutar:>1000 · tarih:bu-hafta · durum:bekliyor" value={query} onValueChange={setQuery}/>
    <CommandList><CommandEmpty>Sonuç yok</CommandEmpty>
      {needle === "?" && <p className="px-4 py-3 text-xs leading-6 text-muted-foreground">Operatörler: müşteri:Ahmet · tutar:&gt;1000 · tarih:bugün / bu-hafta · durum:bekliyor · iş:montaj · ekipman:tırpan</p>}
      {filteredJobs.length > 0 && <CommandGroup heading="İşler">{filteredJobs.map((job) => <CommandItem key={job.id} value={job.id} onSelect={() => { onOpenChange(false); void navigate({ to: "/isler" }); }}>{job.payload.title} <span className="ml-auto text-xs text-muted-foreground">{String(job.payload.status ?? "Bekliyor")} · {String(job.payload.date ?? "")}</span></CommandItem>)}</CommandGroup>}
      {filteredEquipment.length > 0 && <CommandGroup heading="Ekipman">{filteredEquipment.map((row) => <CommandItem key={row.id} value={row.id} onSelect={() => { onOpenChange(false); void navigate({ to: "/ekipman" }); }}>{String(row.payload.name)} <span className="ml-auto text-xs text-muted-foreground">{String(row.payload.code ?? "")}</span></CommandItem>)}</CommandGroup>}
      {filteredCustomers.length > 0 && <CommandGroup heading="Müşteriler">{filteredCustomers.map((customer) => <CommandItem key={customer.id} value={customer.id} onSelect={() => pick(customer.id)}>{customer.name}<span className="ml-auto text-xs text-muted-foreground">{customer.phone}</span></CommandItem>)}</CommandGroup>}
      {filteredTxs.length > 0 && <CommandGroup heading="İşlemler">{filteredTxs.map((transaction) => <CommandItem key={transaction.id} value={transaction.id} onSelect={() => transaction.customer_id ? pick(transaction.customer_id) : void navigate({ to: "/borc" })}>{nameOf(transaction.customer_id)} · {transaction.description || (transaction.kind === "debt" ? "Borç" : "Tahsilat")}<span className="num ml-auto text-xs">{formatTL(transaction.amount)}</span></CommandItem>)}</CommandGroup>}
      {filteredExpenses.length > 0 && <CommandGroup heading="Giderler">{filteredExpenses.map((expense) => <CommandItem key={expense.id} value={expense.id} onSelect={() => { onOpenChange(false); void navigate({ to: "/giderler" }); }}>{canUseCategory(expense.category) ? EXPENSE_LABELS[expense.category] : "Premium kategorisi"} · {expense.description || formatDate(expense.occurred_on)}<span className="num ml-auto text-xs">{formatTL(expense.amount)}</span></CommandItem>)}</CommandGroup>}
    </CommandList>
  </CommandDialog>;
}
