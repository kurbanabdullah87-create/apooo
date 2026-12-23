import { useEffect, useState } from "react";
import { useCustomers, useTransactions } from "@/lib/data";
import { useRecords, type WorkRecord } from "@/lib/work";
import { formatTL } from "@/lib/finance";
import { offerConversionRate } from "@/lib/offers";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { paymentInsights } from "./payment-insights";
import { todayISO } from "@/lib/finance";
import { toast } from "sonner";

export function AdvancedReports({ id, en }: { id: number; en: boolean }) {
  const customerReport = id === 151 || id === 152;
  const customers = useCustomers(customerReport);
  const transactions = useTransactions(customerReport);
  const offers = useRecords("offer", id === 53);
  const jobs = useRecords("job", id === 58);
  const prices = useRecords("supplier_price", id === 59 || id === 60);
  const me = useMe();
  const profile = useBusinessProfile();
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
      const insight = paymentInsights(rows, customer.payment_due_days, todayISO());
      return {
        customer,
        score: insight.score,
        balance: insight.outstanding,
        estimate: insight.prediction,
      };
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
    const decided = rows.filter((row) =>
      ["Onaylandı", "Reddedildi"].includes(String(row.payload.status)),
    );
    const approved = decided.filter((row) => row.payload.status === "Onaylandı");
    const averageDiscount = approved.length
      ? approved.reduce((sum, row) => {
          const subtotal = Number(row.payload.subtotal);
          const discount = Number(row.payload.discount);
          return sum + (subtotal > 0 ? (100 * discount) / subtotal : 0);
        }, 0) / approved.length
      : null;
    return (
      <div className="studio-card">
        <output>
          {offerConversionRate(decided.map((row) => ({ status: row.payload.status ?? null })))}%
        </output>
        <p>
          {en ? "Approved / decided offers" : "Onaylanan / sonuçlanan teklifler"} ·{" "}
          {approved.length} / {decided.length}
        </p>
        <p>
          {en ? "Average approved discount" : "Onaylanan ortalama indirim"} ·{" "}
          {averageDiscount === null ? "—" : averageDiscount.toFixed(1) + "%"}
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
      {id === 60 && me.data?.id && (
        <PriceAlarm
          key={me.data.id + profile.activeProfileId}
          scope={me.data.id + ":" + (profile.activeProfileId ?? "team")}
          item={item}
          points={points}
          en={en}
        />
      )}
      {points
        .sort((a, b) => String(b.payload.date).localeCompare(String(a.payload.date)))
        .map((row) => (
          <p key={row.id}>
            {row.payload.item} · {row.payload.date} · {row.payload.price} {row.payload.currency}
          </p>
        ))}
    </div>
  );
}

function PriceAlarm({
  scope,
  item,
  points,
  en,
}: {
  scope: string;
  item: string;
  points: WorkRecord[];
  en: boolean;
}) {
  const key = "saha-price-alert:" + scope + ":" + item.toLocaleLowerCase("tr");
  const [target, setTarget] = useState("");
  useEffect(() => {
    try {
      setTarget(localStorage.getItem(key) ?? "");
    } catch {
      setTarget("");
    }
  }, [key]);
  const latest = [...points]
    .filter(
      (row) =>
        String(row.payload.item ?? "").toLocaleLowerCase("tr") === item.toLocaleLowerCase("tr"),
    )
    .sort((a, b) => String(b.payload.date ?? "").localeCompare(String(a.payload.date ?? "")))[0];
  const price = Number(latest?.payload.price);
  useEffect(() => {
    if (!latest || !target || !Number.isFinite(price) || price > Number(target)) return;
    const marker = `${latest.id}:${target}`;
    try {
      if (localStorage.getItem(key + ":seen") === marker) return;
      localStorage.setItem(key + ":seen", marker);
      toast.success(en ? "Material target reached" : "Malzeme hedef fiyatına ulaştı");
    } catch {
      /* Current view still shows the match. */
    }
  }, [en, key, latest, price, target]);
  return (
    <div className="space-y-2">
      <label>
        {en ? "Target price" : "Hedef fiyat"}
        <input
          type="number"
          min="0"
          step="any"
          value={target}
          onChange={(event) => setTarget(event.target.value)}
        />
      </label>
      <Button
        type="button"
        disabled={!item.trim() || !target || !Number.isFinite(Number(target))}
        onClick={() => {
          try {
            localStorage.setItem(key, target);
          } catch {
            toast.error(en ? "Could not save target" : "Hedef kaydedilemedi");
          }
        }}
      >
        {en ? "Save target" : "Hedefi kaydet"}
      </Button>
      {latest && target && price <= Number(target) && (
        <p role="status">
          {en ? "Target reached" : "Hedef fiyata ulaştı"} · {price}
        </p>
      )}
    </div>
  );
}
