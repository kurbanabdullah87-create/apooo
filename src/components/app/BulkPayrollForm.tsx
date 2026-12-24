import { useMemo, useState } from "react";
import { FormDrawer } from "@/components/app/forms/FormDrawer";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { todayISO } from "@/lib/finance";
import { planBulkPayroll } from "@/lib/bulk-payroll";
import type { Payload, WorkRecord } from "@/lib/work";

export function BulkPayrollForm({ open, onClose, members, workplaces, existing, save }: {
  open: boolean; onClose: () => void; members: { id: string; username: string }[];
  workplaces: WorkRecord[]; existing: WorkRecord[]; save: (owner: string, payload: Payload) => Promise<unknown>;
}) {
  const [owners, setOwners] = useState<string[]>([]);
  const [from, setFrom] = useState(todayISO);
  const [to, setTo] = useState(todayISO);
  const [workplaceId, setWorkplaceId] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const [error, setError] = useState("");
  const plan = useMemo(() => {
    const workplace = workplaces.find((row) => row.id === workplaceId);
    if (!workplace || !owners.length) return { rows: [], error: "" };
    try { return { rows: planBulkPayroll(owners, from, to, workplace, existing), error: "" }; }
    catch (e) { return { rows: [], error: e instanceof Error ? e.message : "Plan oluşturulamadı." }; }
  }, [owners, from, to, workplaceId, workplaces, existing]);
  const key = (owner: string, payload: Payload) => owner + ":" + payload.date + ":" + payload.workplace_id;
  async function submit() {
    if (busy || !navigator.onLine || plan.error) return;
    setBusy(true); setError("");
    const completed = new Set(done);
    try {
      for (const row of plan.rows) {
        const id = key(row.owner_id, row.payload);
        if (completed.has(id)) continue;
        await save(row.owner_id, row.payload);
        completed.add(id);
        setDone([...completed]);
      }
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "Bazı kayıtlar kaydedilemedi. Başarılı kayıtlar tekrar gönderilmez."); }
    finally { setBusy(false); }
  }
  const remaining = plan.rows.filter((row) => !done.includes(key(row.owner_id, row.payload))).length;
  return <FormDrawer open={open} onOpenChange={(next) => { if (!next && !busy) onClose(); }} title="Toplu yevmiye ekle" busy={busy}
    canSubmit={remaining > 0 && !plan.error && navigator.onLine} onSubmit={() => void submit()}>
    <div className="space-y-2"><Label>Çalışanlar</Label>{members.map((member) => <label key={member.id} className="flex min-h-11 items-center gap-3">
      <input type="checkbox" checked={owners.includes(member.id)} onChange={(e) => setOwners((old) => e.target.checked ? [...old, member.id] : old.filter((id) => id !== member.id))}/>{member.username}
    </label>)}</div>
    <label className="block space-y-2"><span>İşyeri</span><select className="h-11 w-full rounded-xl border bg-background px-3" value={workplaceId} onChange={(e) => setWorkplaceId(e.target.value)}>
      <option value="">Seçin</option>{workplaces.map((w) => <option key={w.id} value={w.id}>{String(w.payload.name ?? "İşyeri")}</option>)}
    </select></label>
    <div className="grid grid-cols-2 gap-3">
      <label className="space-y-2"><span>Başlangıç</span><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)}/></label>
      <label className="space-y-2"><span>Bitiş</span><Input type="date" value={to} onChange={(e) => setTo(e.target.value)}/></label>
    </div>
    <p role="status" className="text-sm">Kaydedilecek: {remaining} · Tamamlanan: {done.length}. Mevcut kayıtlar atlanır.</p>
    {(error || plan.error || !navigator.onLine) && <p role="alert" className="text-sm text-destructive">{error || plan.error || "Bağlantı gerekli."}</p>}
  </FormDrawer>;
}
