import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { calculateOffer, type OfferLine } from "@/lib/offers";
import { formatTL, todayISO } from "@/lib/finance";
import type { Payload, WorkRecord } from "@/lib/work";

export function OfferRevisions({ row, lines, related, save }: {
  row: WorkRecord; lines: OfferLine[]; related: WorkRecord[]; save: (payload: Payload) => Promise<unknown>;
}) {
  const [draft, setDraft] = useState<OfferLine[] | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const root = String(row.payload.revision_root ?? row.id);
  const vat = Number(row.payload.vat_rate ?? 0);
  const discount = Number(row.payload.discount ?? 0);
  const before = calculateOffer(lines, vat, discount);
  const after = calculateOffer(draft ?? lines, vat, discount);
  const valid = Boolean(draft?.length && draft.every((line) => line.description.trim() && line.quantity > 0 && line.unitPrice >= 0));
  function update(index: number, patch: Partial<OfferLine>) {
    setDraft((old) => old?.map((line, i) => i === index ? { ...line, ...patch } : line) ?? null);
    setPreview(false);
  }
  async function submit() {
    if (!draft || !valid || busy) return;
    setBusy(true); setError("");
    try {
      const number = Math.max(1, ...related.map((r) => Number(r.payload.revision_number) || 1)) + 1;
      const { revision_root: _root, revision_number: _number, converted_job_id: _job, ...base } = row.payload;
      await save({ ...base, status: "Taslak", items_json: JSON.stringify(draft), subtotal: after.subtotal,
        discount: after.discount, total: after.total, revision_root: root, revision_number: number,
        revision_previous: row.id, created_on: todayISO() });
      setDraft(null); setPreview(false);
    } catch { setError("Revizyon kaydedilemedi."); }
    finally { setBusy(false); }
  }
  return <details className="rounded-xl border p-3 text-sm">
    <summary className="cursor-pointer font-medium">Revizyonlar · {String(row.payload.revision_number ?? 1)}</summary>
    <div className="mt-3 space-y-2">
      <ul className="text-xs text-muted-foreground">{related.map((r) => <li key={r.id}>Sürüm {String(r.payload.revision_number ?? 1)} · {formatTL(Number(r.payload.total ?? 0))}</li>)}</ul>
      {!draft && <Button variant="outline" onClick={() => { setDraft(lines.map((line) => ({ ...line }))); setPreview(false); }}>Yeni revizyon</Button>}
      {draft?.map((line, i) => <div key={i} className="grid grid-cols-[1fr_5rem_6rem] gap-1">
        <Input aria-label="Kalem" value={line.description} onChange={(e) => update(i, { description: e.target.value })} />
        <Input aria-label="Miktar" type="number" min="0" value={line.quantity} onChange={(e) => update(i, { quantity: Number(e.target.value) })} />
        <Input aria-label="Birim fiyat" type="number" min="0" value={line.unitPrice} onChange={(e) => update(i, { unitPrice: Number(e.target.value) })} />
      </div>)}
      {draft && (preview ? <div className="space-y-1 rounded-lg border bg-muted/30 p-2">
        <p>Önce {formatTL(before.total)} · Sonra {formatTL(after.total)}</p>
        <p>Fark {formatTL(after.total - before.total)}</p>
        {draft.map((line, i) => <p key={i} className="text-xs">{lines[i]?.description ?? "Yeni"} · {lines[i] ? formatTL(lines[i]!.quantity * lines[i]!.unitPrice) : "—"} → {formatTL(line.quantity * line.unitPrice)}</p>)}
        <Button disabled={busy} onClick={() => void submit()}>Revizyonu kaydet</Button>
        <Button variant="ghost" onClick={() => setPreview(false)}>Düzenle</Button>
      </div> : <Button disabled={!valid} onClick={() => setPreview(true)}>Farkları önizle</Button>)}
      {draft && <Button variant="ghost" onClick={() => { setDraft(null); setPreview(false); }}>Vazgeç</Button>}
      {error && <p role="status">{error}</p>}
    </div>
  </details>;
}
