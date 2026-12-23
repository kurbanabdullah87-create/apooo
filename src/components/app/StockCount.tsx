import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CodeScanner } from "@/components/app/CodeScanner";
import { stockBalance } from "@/lib/stock";
import { todayISO } from "@/lib/finance";
import type { Payload, WorkRecord } from "@/lib/work";

export function StockCount({ items, movements, save }: { items: WorkRecord[]; movements: WorkRecord[]; save: (payload: Payload) => Promise<unknown> }) {
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [scan, setScan] = useState(false); const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false); const [message, setMessage] = useState("");
  const rows = useMemo(() => items.map((item) => ({
    item, balance: stockBalance({ id: item.id, payload: { initial_stock: item.payload.initial_stock ?? null } },
      movements.map((row) => ({ payload: { item_id: row.payload.item_id ?? null, operation: row.payload.operation ?? null, quantity: row.payload.quantity ?? null } }))),
  })), [items, movements]);
  function read(code: string) {
    setScan(false);
    const item = items.find((row) => row.id === code || row.payload.barcode === code);
    if (!item) { setMessage("Barkoda ait ürün bulunamadı."); return; }
    setCounts((old) => ({ ...old, [item.id]: String((Number(old[item.id]) || 0) + 1) }));
    setMessage("Ürün sayımı bir artırıldı."); setPreview(false);
  }
  const plan = rows.filter(({ item }) => counts[item.id] !== undefined && counts[item.id] !== "" && Number.isFinite(Number(counts[item.id])) && Number(counts[item.id]) >= 0)
    .map(({ item, balance }) => ({ item, balance, count: Number(counts[item.id]), diff: Number(counts[item.id]) - balance }));
  async function apply() {
    setBusy(true); let completed = 0;
    for (const row of plan) {
      try {
        if (row.diff) await save({ item_id: row.item.id, operation: row.diff > 0 ? "in" : "out", quantity: Math.abs(row.diff),
          unit_cost: Number(row.item.payload.cost ?? 0), date: todayISO(), notes: "Sayım düzeltmesi" });
        setCounts((old) => { const next = { ...old }; delete next[row.item.id]; return next; });
        completed++;
      } catch { break; }
    }
    setBusy(false); setPreview(false); setMessage(completed + " satır işlendi. Kalanları kontrol edin.");
  }
  return <details className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">Barkodla stok sayımı</summary>
    <div className="mt-3 space-y-2"><Button variant="outline" disabled={busy} onClick={() => setScan(true)}>Barkod okut</Button>
      {scan && <CodeScanner onRead={read} onClose={() => setScan(false)} />}
      {rows.map(({ item, balance }) => <label key={item.id} className="grid grid-cols-[1fr_6rem] items-center gap-2 text-sm">
        <span>{String(item.payload.name ?? "Ürün")} · Kayıt {balance}</span>
        <Input type="number" min="0" step="any" placeholder="Sayım" value={counts[item.id] ?? ""} disabled={busy}
          onChange={(e) => { setCounts((old) => ({ ...old, [item.id]: e.target.value })); setPreview(false); }} />
      </label>)}
      {preview ? <div className="space-y-1 rounded-lg border p-2 text-xs">
        {plan.map(({ item, diff }) => <p key={item.id}>{String(item.payload.name)} · {diff > 0 ? "+" : ""}{diff}</p>)}
        <Button disabled={busy} onClick={() => void apply()}>Farkları kaydet</Button>
        <Button variant="ghost" onClick={() => setPreview(false)}>Düzenle</Button>
      </div> : <Button disabled={!plan.length || busy} onClick={() => setPreview(true)}>Farkları önizle</Button>}
      {message && <p role="status" className="text-xs">{message}</p>}
    </div>
  </details>;
}
