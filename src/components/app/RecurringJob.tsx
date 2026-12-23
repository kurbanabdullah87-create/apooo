import { useState } from "react";
import { Button } from "@/components/ui/button";
import { nextRecurringDate, type RecurringFrequency } from "@/lib/recurring";
import type { Payload } from "@/lib/work";

export type JobFrequency = "weekly" | "monthly" | "seasonal";
export function nextJobDate(date: string, frequency: JobFrequency) {
  const kind: RecurringFrequency = frequency === "seasonal" ? "monthly" : frequency;
  return nextRecurringDate(date, kind, frequency === "seasonal" ? 3 : 1);
}
export function RecurringJob({ payload, configure, next }: { payload: Payload; configure: (frequency: JobFrequency) => Promise<void>; next: (date: string, frequency: JobFrequency) => void }) {
  const initial = String(payload.recurring_frequency ?? "weekly");
  const [frequency, setFrequency] = useState<JobFrequency>(initial === "monthly" || initial === "seasonal" ? initial : "weekly");
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  let date = "";
  try { date = nextJobDate(String(payload.date ?? ""), frequency); } catch { /* date required */ }
  async function save() {
    setBusy(true);
    try { await configure(frequency); setMessage("Tekrar sıklığı kaydedildi."); }
    catch { setMessage("Tekrar sıklığı kaydedilemedi."); }
    finally { setBusy(false); }
  }
  return <details className="rounded-xl border bg-background p-3"><summary className="cursor-pointer text-sm font-medium">Tekrarlayan iş planı</summary>
    <div className="mt-2 space-y-2 text-sm">
      <select value={frequency} onChange={(e) => setFrequency(e.target.value as JobFrequency)} className="h-10 w-full rounded-lg border bg-background px-2">
        <option value="weekly">Haftalık</option><option value="monthly">Aylık</option><option value="seasonal">Mevsimlik · 3 ay</option>
      </select>
      <p className="text-xs text-muted-foreground">Sonraki tarih · {date || "Tarih gerekli"}</p>
      <div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={() => void save()}>Planı kaydet</Button>
        <Button disabled={!date} onClick={() => next(date, frequency)}>Sonraki işi hazırla</Button></div>
      {message && <p role="status" className="text-xs">{message}</p>}
    </div>
  </details>;
}
