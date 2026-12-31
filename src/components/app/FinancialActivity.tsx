import { useMemo, useState } from 'react';
import type { FinancialRow } from '@/lib/financial-activity';

function displayAmount(amount: number, currency: string) {
  try { return new Intl.NumberFormat('tr-TR', { style: 'currency', currency }).format(amount); }
  catch { return `${new Intl.NumberFormat('tr-TR').format(amount)} · ${currency}`; }
}

export function FinancialActivity({ rows, error, loading, refresh }: {
  rows: FinancialRow[]; error: boolean; loading: boolean; refresh: () => void;
}) {
  const [limit, setLimit] = useState(30);
  const [filter, setFilter] = useState<'all' | FinancialRow['state']>('all');
  const visible = useMemo(() => rows.filter((r) => filter === 'all' || r.state === filter), [rows, filter]);
  return <section className="space-y-3 rounded-2xl border bg-card p-4" aria-label="Uygulama para akışı">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Uygulama para akışı</h2>
      <button type="button" className="min-h-12 rounded-xl border px-3 text-sm" onClick={refresh}>Yenile</button></div>
    <p className="text-sm text-muted-foreground">Cari, borç, gider ve personel kayıtları burada görünür. Plan ve hak edişler nakit bakiyesine eklenmez.</p>
    <div className="flex flex-wrap gap-2">{([['all', 'Tümü'], ['cash', 'Gerçekleşen'], ['accrual', 'Borç ve hak ediş'], ['planned', 'Planlanan']] as const).map(([value, label]) =>
      <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setLimit(30); }} className={`min-h-12 rounded-xl border px-3 text-sm ${filter === value ? 'border-primary bg-primary/10 text-primary' : ''}`}>{label}</button>)}</div>
    {error && <p role="alert" className="text-sm text-destructive">Bazı kayıtlar alınamadı. Bağlantınızı kontrol edip yenileyin.</p>}
    {loading && !rows.length && <p className="text-sm text-muted-foreground">Kayıtlar alınıyor…</p>}
    {!loading && !error && !visible.length && <p className="text-sm text-muted-foreground">Bu görünümde kayıt bulunmuyor.</p>}
    {visible.slice(0, limit).map((row) => <details key={row.id} className="rounded-xl border px-3 py-2">
      <summary className="flex min-h-10 cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">{row.label}</span><span className="tabular-nums">{displayAmount(row.amount, row.currency)}</span>
      </summary>
      <p className="text-sm text-muted-foreground">{row.date.slice(0, 10)} · {row.state === 'cash' ? (row.direction === 'incoming' ? 'Nakit girişi' : 'Nakit çıkışı') : row.state === 'accrual' ? 'Tahakkuk · nakit değil' : 'Plan · nakit değil'}{row.detail ? ` · ${row.detail}` : ''}</p>
    </details>)}
    {visible.length > limit && <button type="button" className="min-h-12 rounded-xl border px-4 text-sm" onClick={() => setLimit((n) => n + 30)}>Daha fazla göster</button>}
  </section>;
}
