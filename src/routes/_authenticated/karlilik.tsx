import { createFileRoute, Link } from "@tanstack/react-router";
import { CustomerProfitSummary } from "@/components/app/CustomerProfitSummary";
import { useState } from "react";
import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { formatTL, monthKey, todayISO } from "@/lib/finance";
import { pageHead, useRecords } from "@/lib/work";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/karlilik")({
  head: () => pageHead("İş kârlılığı", "Tahsilatlar, malzeme, bağlı giderler ve net iş kârı."),
  component: ProfitabilityPage,
});

function ProfitabilityPage() {
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [sort, setSort] = useState<"best" | "worst">("best");
  const jobs = useRecords("job");
  const transactions = useTransactions();
  const expenses = useExpenses();
  const customers = useCustomers();
  const queries = [jobs, transactions, expenses];
  const customerNames = new Map((customers.data ?? []).map((customer) => [customer.id, customer.name]));
  const collected = new Map<string, number>();
  const jobExpenses = new Map<string, number>();
  let unlinkedPayments = 0;
  for (const tx of transactions.data ?? []) {
    if (tx.kind !== "payment" || !tx.occurred_on.startsWith(month)) continue;
    const jobId = "job_record_id" in tx && typeof tx.job_record_id === "string" ? tx.job_record_id : "";
    if (!jobId) unlinkedPayments += Number(tx.amount);
    else collected.set(jobId, (collected.get(jobId) ?? 0) + Number(tx.amount));
  }
  for (const expense of expenses.data ?? []) {
    if (!expense.job_record_id || !expense.occurred_on.startsWith(month)) continue;
    jobExpenses.set(expense.job_record_id, (jobExpenses.get(expense.job_record_id) ?? 0) + Number(expense.amount));
  }

  const rows = (jobs.data ?? []).flatMap((job) => {
    const jobMonth = String(job.payload.date || job.created_at).slice(0, 7);
    if (jobMonth !== month && !collected.has(job.id) && !jobExpenses.has(job.id)) return [];
    const revenue = collected.get(job.id) ?? 0;
    const material = jobMonth === month ? Number(job.payload.material_cost ?? 0) || 0 : 0;
    const expense = jobExpenses.get(job.id) ?? 0;
    const net = revenue - material - expense;
    return [{ job, revenue, material, expense, net, margin: revenue > 0 ? net / revenue * 100 : null }];
  }).sort((a, b) => sort === "best" ? b.net - a.net : a.net - b.net);
  const totals = rows.reduce((total, row) => ({
    cash: total.cash + row.revenue, material: total.material + row.material,
    expenses: total.expenses + row.expense, net: total.net + row.net,
  }), { cash: 0, material: 0, expenses: 0, net: 0 });
  const percent = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

  return <main className="mx-auto max-w-5xl space-y-4 pb-8">
    <CustomerProfitSummary month={month} />
    <header className="flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-3xl font-bold">İş kârlılığı</h1>
      <div className="flex flex-wrap items-end gap-2">
        <div><Label htmlFor="profit-month">Ay</Label><Input id="profit-month" type="month" value={month} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }}/></div>
        <div><Label htmlFor="profit-order">Sıralama</Label>
          <select id="profit-order" className="block min-h-10 rounded-lg border bg-background px-2 text-sm" value={sort} onChange={(event) => setSort(event.target.value === "worst" ? "worst" : "best")}>
            <option value="best">En kârlıdan</option><option value="worst">En az kârlıdan</option>
          </select>
        </div>
      </div>
    </header>
    {queries.some((query) => query.isError) ? <p role="alert" className="text-destructive">İş, tahsilat veya gider kayıtlarından biri yüklenemedi.</p>
      : queries.some((query) => query.isLoading) ? <div className="shimmer-skeleton h-28 rounded-xl" aria-label="Kârlılık yükleniyor"/>
      : <>
        <section className="rounded-2xl border bg-card p-4" aria-label="Ay özeti">
          <p className="workshop-label text-muted-foreground">Aylık net kâr</p>
          <p className={"font-display text-[44px] font-bold leading-tight tabular-nums " + (totals.net < 0 ? "text-destructive" : "text-foreground")}>{formatTL(totals.net)}</p>
          <dl className="mt-2 grid grid-cols-3 gap-2 border-t pt-3 text-sm">
            <div><dt className="text-muted-foreground">Tahsilat</dt><dd className="font-bold tabular-nums text-success">{formatTL(totals.cash)}</dd></div>
            <div><dt className="text-muted-foreground">Malzeme</dt><dd className="font-bold tabular-nums">{formatTL(totals.material)}</dd></div>
            <div><dt className="text-muted-foreground">Bağlı gider</dt><dd className="font-bold tabular-nums">{formatTL(totals.expenses)}</dd></div>
          </dl>
        </section>
        <p className="text-xs text-muted-foreground">İşle ilişkilendirilmiş tahsilatlar ve giderler hesaplanır. Malzeme maliyeti işin tarihindeki aya yazılır.{unlinkedPayments > 0 ? " İşe bağlanmamış tahsilat: " + formatTL(unlinkedPayments) + "." : ""}</p>
        {rows.length === 0 ? <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">Bu ay için iş veya işe bağlı hareket yok.</p>
          : <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{rows.map(({ job, revenue, material, expense, net, margin }) => (
            <li key={job.id}><Link to="/isler" search={{ job: job.id }} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-muted">
              <span className="min-w-0">
                <span className="block font-semibold">{String(job.payload.title || "İş")}</span>
                <span className="block text-xs text-muted-foreground">{customerNames.get(String(job.payload.customer_id ?? "")) ?? "Müşteri belirtilmemiş"}</span>
                <span className="mt-1 block text-xs text-muted-foreground">Tahsilat {formatTL(revenue)} · Malzeme {formatTL(material)} · Gider {formatTL(expense)}</span>
              </span>
              <span className="ml-auto text-right">
                <strong className={"block tabular-nums " + (net < 0 ? "text-destructive" : "text-success")}>{formatTL(net)}</strong>
                <span className="text-xs text-muted-foreground">Marj {margin === null ? "—" : "%" + percent.format(margin)}</span>
                {net < 0 && <span className="ml-2 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">Zarar</span>}
              </span>
            </Link></li>
          ))}</ul>}
      </>}
  </main>;
}
