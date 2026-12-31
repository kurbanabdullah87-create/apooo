import { formatCurrency } from "@/lib/currency";
import { paymentTotals, type paymentRows } from "@/lib/apprentice-payments";

type Rows = ReturnType<typeof paymentRows>;

export function ApprenticeCharts({ rows, month, days }: { rows: Rows; month: string; days: number }) {
  const totals = paymentTotals(rows);
  return <div className="space-y-4">
    {[...totals].map(([currency, total]) => {
      const daily = Array.from({ length: days }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, "0")}`;
        return { day: i + 1, amount: rows.filter(r => r.currency === currency && r.kind === "payroll" && r.date === date).reduce((sum, r) => sum + r.total, 0) };
      });
      const peak = Math.max(0, ...daily.map(d => d.amount));
      const remaining = total.earned - total.advance - total.paid;
      const parts = [
        { label: "Avans", value: total.advance, color: "#d69a32" },
        { label: "Ödenen", value: total.paid, color: "#338cc4" },
        { label: "Kalan", value: Math.max(0, remaining), color: "#249e83" },
      ];
      const sum = parts.reduce((s, p) => s + p.value, 0);
      let cursor = 0;
      const stops = parts.map(p => {
        const start = cursor;
        cursor += sum ? p.value / sum * 100 : 0;
        return `${p.color} ${start}% ${cursor}%`;
      });
      return <section key={currency} className="grid gap-3 lg:grid-cols-[1.6fr_1fr]" aria-label={`${currency} aylık grafikler`}>
        <div className="min-w-0 rounded-2xl border bg-card p-4">
          <h2 className="font-semibold">Günlük hak ediş · {currency}</h2>
          <p className="mt-1 text-xs text-muted-foreground">Seçilen ayın günlerine göre kazanç</p>
          <div className="mt-4 flex h-32 items-end gap-[2px] border-b" role="img" aria-label={`Günlük hak ediş grafiği. En yüksek ${formatCurrency(peak, currency, 2)}`}>
            {daily.map(d => <div key={d.day} className="min-w-0 flex-1 rounded-t-sm bg-primary/75" title={`${d.day}. gün: ${formatCurrency(d.amount, currency, 2)}`} style={{ height: peak && d.amount ? `${d.amount / peak * 100}%` : "2px" }}/>)}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground"><span>1</span><span>15</span><span>{days}</span></div>
          <details className="mt-2 text-xs text-muted-foreground"><summary className="cursor-pointer">Günlük tutarları göster</summary>
            <ul className="mt-2 space-y-1">{daily.filter(d => d.amount > 0).map(d => <li key={d.day} className="flex justify-between"><span>{d.day}. gün</span><span>{formatCurrency(d.amount, currency, 2)}</span></li>)}</ul>
          </details>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <h2 className="font-semibold">Ödeme dağılımı · {currency}</h2>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <div className="grid size-24 shrink-0 place-items-center rounded-full" style={{ background: sum ? `conic-gradient(${stops.join(",")})` : "var(--muted)" }} aria-hidden="true">
              <div className="grid size-[72px] place-items-center rounded-full bg-card text-xs text-muted-foreground">Aylık</div>
            </div>
            <dl className="min-w-0 flex-1 space-y-2 text-sm">{parts.map(p => <div key={p.label} className="flex items-center gap-2">
              <span className="size-2 shrink-0 rounded-full" style={{ background: p.color }}/><dt className="text-muted-foreground">{p.label}</dt><dd className="ml-auto text-right font-medium tabular-nums">{formatCurrency(p.value, currency, 2)}</dd>
            </div>)}</dl>
          </div>
          {remaining < 0 && <p className="mt-3 text-xs text-muted-foreground">Hak edişi aşan ödeme: {formatCurrency(-remaining, currency, 2)}</p>}
        </div>
      </section>;
    })}
  </div>;
}
