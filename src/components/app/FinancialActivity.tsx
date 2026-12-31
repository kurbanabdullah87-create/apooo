import { useMemo, useState } from 'react';
import { useCustomers, useExpenses, useTransactions } from '@/lib/data';
import { payrollEntryAmount, useRecords } from '@/lib/work';

type Activity = { id: string; date: string; label: string; detail: string; amount: number; currency: string | undefined };

function currencyOf(value: unknown): string | undefined {
  return typeof value === 'string' && /^[A-Z]{3}$/.test(value) ? value : undefined;
}

function displayAmount(amount: number, currency?: string) {
  return currency
    ? new Intl.NumberFormat('tr-TR', { style: 'currency', currency }).format(amount)
    : new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(amount) + ' · Birim belirtilmemiş';
}

/** Source records are shown separately from cash balances to avoid double counting. */
export function FinancialActivity() {
  const transactions = useTransactions();
  const expenses = useExpenses();
  const customers = useCustomers();
  const payroll = useRecords('payroll');
  const advances = useRecords('advance');
  const payments = useRecords('payment');
  const jobs = useRecords('job');
  const offers = useRecords('offer');
  const [limit, setLimit] = useState(50);
  const rows = useMemo(() => {
    const result: Activity[] = [];
    const names = new Map((customers.data ?? []).map((customer) => [customer.id, customer.name]));
    for (const row of transactions.data ?? []) result.push({ id: `c:${row.id}`, date: row.occurred_on, label: row.kind === 'payment' ? 'Tahsilat' : 'Cari borç kaydı', detail: names.get(row.customer_id) ?? 'Cari kayıt', amount: Number(row.amount), currency: 'currency' in row ? currencyOf(row.currency) : undefined });
    for (const row of expenses.data ?? []) result.push({ id: `e:${row.id}`, date: row.occurred_on, label: 'Gider', detail: row.description || row.category, amount: Number(row.amount), currency: 'currency' in row ? currencyOf(row.currency) : undefined });
    for (const row of payroll.data ?? []) result.push({ id: `y:${row.id}`, date: String(row.payload.date ?? row.created_at), label: 'Yevmiye hak edişi', detail: String(row.payload.name ?? row.payload.workplace_name ?? ''), amount: payrollEntryAmount(row.payload), currency: currencyOf(row.payload.currency) });
    for (const row of advances.data ?? []) result.push({ id: `a:${row.id}`, date: String(row.payload.date ?? row.created_at), label: 'Avans', detail: String(row.payload.notes ?? ''), amount: Number(row.payload.amount), currency: currencyOf(row.payload.currency) });
    for (const row of payments.data ?? []) result.push({ id: `p:${row.id}`, date: String(row.payload.date ?? row.created_at), label: 'Yevmiye ödemesi', detail: String(row.payload.notes ?? ''), amount: Number(row.payload.amount), currency: currencyOf(row.payload.currency) });
    for (const row of jobs.data ?? []) result.push({ id: `j:${row.id}`, date: String(row.payload.date ?? row.created_at), label: 'İş bedeli · plan', detail: String(row.payload.title ?? ''), amount: Number(row.payload.price), currency: currencyOf(row.payload.currency) });
    for (const row of offers.data ?? []) result.push({ id: `o:${row.id}`, date: String(row.payload.date ?? row.created_at), label: 'Teklif · plan', detail: String(row.payload.title ?? ''), amount: Number(row.payload.total), currency: currencyOf(row.payload.currency) });
    return result.filter((row) => Number.isFinite(row.amount) && row.amount !== 0).sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions.data, expenses.data, customers.data, payroll.data, advances.data, payments.data, jobs.data, offers.data]);

  return <section className="space-y-3 rounded-2xl border bg-card p-4">
    <h2 className="font-semibold">Uygulama finans kayıtları</h2>
    <p className="text-sm text-muted-foreground">İş, teklif ve hak ediş tutarları plan veya tahakkuktur. Bu liste kasa bakiyesine tekrar eklenmez.</p>
    {[transactions, expenses, customers, payroll, advances, payments, jobs, offers].some((query) => query.isError) && <p role="alert" className="text-sm text-destructive">Bazı kayıtlar yüklenemedi. Bağlantınızı kontrol edip sayfayı yenileyin.</p>}
    {rows.length === 0 ? <p className="text-sm text-muted-foreground">Gösterilecek tutarlı kayıt yok.</p> : rows.slice(0, limit).map((row) => <details key={row.id} className="rounded-xl border px-3 py-2">
      <summary className="cursor-pointer py-2 text-sm"><span className="font-medium">{row.label}</span><span className="float-right ml-2 tabular-nums">{displayAmount(row.amount, row.currency)}</span></summary>
      <p className="text-sm text-muted-foreground">{row.date.slice(0, 10)}{row.detail ? ` · ${row.detail}` : ''}</p>
    </details>)}
    {rows.length > limit && <button type="button" className="min-h-12 rounded-xl border px-4 text-sm" onClick={() => setLimit((n) => n + 50)}>Daha fazla göster</button>}
  </section>;
}
