import { useState } from "react";
import { useCustomers, useTransactions } from "@/lib/data";
import { useRecords } from "@/lib/work";
import { formatTL } from "@/lib/finance";
import { offerConversionRate } from "@/lib/offers";
import { Button } from "@/components/ui/button";

export function AdvancedReports({ id, en }: { id: number; en: boolean }) {
  const customerReport = id === 151 || id === 152;
  const customers = useCustomers(customerReport);
  const transactions = useTransactions(customerReport);
  const offers = useRecords("offer", id === 53);
  const jobs = useRecords("job", id === 58);
  const prices = useRecords("supplier_price", id === 59);
  const [item, setItem] = useState("");
  const active = customerReport
    ? [customers, transactions]
    : id === 53
      ? [offers]
      : id === 58
        ? [jobs]
        : [prices];
  if (active.some((query) => query.isLoading))
    return <progress aria-label={en ? "Loading" : "Yükleniyor"} />;
  if (active.some((query) => query.isError))
    return (
      <Button onClick={() => active.forEach((query) => void query.refetch())}>
        {en ? "Retry" : "Yeniden dene"}
      </Button>
    );

  if (customerReport) {
    const data = (customers.data ?? []).map((customer) => {
      const rows = (transactions.data ?? []).filter((tx) => tx.customer_id === customer.id);
      const debt = rows.filter((tx) => tx.kind === "debt").reduce((sum, tx) => sum + tx.amount, 0);
      const paid = rows
        .filter((tx) => tx.kind === "payment")
        .reduce((sum, tx) => sum + tx.amount, 0);
      const score = debt > 0 ? Math.max(0, Math.min(100, Math.round((100 * paid) / debt))) : null;
      const days = rows.filter((tx) => tx.kind === "payment").map((tx) => tx.occurred_on);
      const last = days.sort().at(-1);
      const estimate =
        last && customer.payment_due_days > 0
          ? new Date(Date.parse(last + "T12:00:00Z") + customer.payment_due_days * 86400000)
              .toISOString()
              .slice(0, 10)
          : null;
      return { customer, score, balance: Math.max(0, debt - paid), estimate };
    });
    return (
      <div className="studio-card space-y-3">
        {!data.length && <p>{en ? "No customers" : "Müşteri kaydı yok"}</p>}
        {data.map(({ customer, score, balance, estimate }) => (
          <article key={customer.id} className="rounded-xl border p-3">
            <strong>{customer.name}</strong>
            {id === 151 ? (
              <p>
                {en ? "Collection ratio" : "Tahsilat oranı"} ·{" "}
                {score === null ? "—" : score + "/100"}
              </p>
            ) : (
              <p>
                {en ? "Approximate next date" : "Yaklaşık sonraki tarih"} · {estimate ?? "—"} ·{" "}
                {formatTL(balance)}
              </p>
            )}
          </article>
        ))}
      </div>
    );
  }
  if (id === 53) {
    const rows = offers.data ?? [];
    return (
      <div className="studio-card">
        <output>
          {offerConversionRate(rows.map((row) => ({ status: row.payload.status ?? null })))}%
        </output>
        <p>
          {en ? "Approved / decided offers" : "Onaylanan / sonuçlanan teklifler"} · {rows.length}
        </p>
      </div>
    );
  }
  if (id === 58) {
    const monthly = Array.from(
      { length: 12 },
      (_, index) =>
        (jobs.data ?? []).filter(
          (row) =>
            !row.payload.trashed_at &&
            !row.payload.archived &&
            Number(String(row.payload.date ?? "").slice(5, 7)) === index + 1,
        ).length,
    );
    return (
      <div className="studio-card grid grid-cols-3 gap-2">
        {monthly.map((count, index) => (
          <p key={index}>
            {index + 1}. {en ? "month" : "ay"} · {count}
          </p>
        ))}
      </div>
    );
  }
  const points = (prices.data ?? []).filter(
    (row) =>
      !item ||
      String(row.payload.item ?? "")
        .toLocaleLowerCase("tr")
        .includes(item.toLocaleLowerCase("tr")),
  );
  return (
    <div className="studio-card">
      <input
        aria-label={en ? "Material" : "Malzeme"}
        value={item}
        onChange={(event) => setItem(event.target.value)}
      />
      {!points.length && <p>{en ? "No prices" : "Fiyat kaydı yok"}</p>}
      {points.map((row) => (
        <p key={row.id}>
          {row.payload.item} · {row.payload.date} · {row.payload.price} {row.payload.currency}
        </p>
      ))}
    </div>
  );
}
