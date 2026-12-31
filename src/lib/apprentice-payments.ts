import { payrollEntryAmount, type Payload } from "@/lib/work";

export type ApprenticeKind = "job" | "payroll" | "advance" | "payment";
export type ApprenticePayment = { id: string; kind: ApprenticeKind; payload: Record<string, unknown>; created_at: string };

export function paymentRows(records: ApprenticePayment[], month: string) {
  return records.map((r) => {
    const payload = Object.fromEntries(Object.entries(r.payload).filter(([, v]) => v === null || ["string", "number", "boolean"].includes(typeof v))) as Payload;
    const date = String(payload.date || r.created_at).slice(0, 10);
    const currency = /^[A-Z]{3}$/.test(String(payload.currency ?? "TRY")) ? String(payload.currency ?? "TRY") : "TRY";
    const value = r.kind === "payroll" ? payrollEntryAmount(payload) : r.kind === "job" ? 0 : Number(payload.amount ?? 0);
    return { ...r, date, currency, total: Number.isFinite(value) && value > 0 ? value : 0 };
  }).filter((r) => {
    const assigned = r.kind !== "payroll" && r.kind !== "job" ? String(r.payload.payroll_month ?? "") : "";
    return (/^\d{4}-(0[1-9]|1[0-2])$/.test(assigned) ? assigned : r.date.slice(0, 7)) === month;
  });
}

export function paymentTotals(rows: ReturnType<typeof paymentRows>) {
  const totals = new Map<string, { earned: number; advance: number; paid: number }>();
  for (const r of rows) {
    if (r.kind === "job") continue;
    const t = totals.get(r.currency) ?? { earned: 0, advance: 0, paid: 0 };
    if (r.kind === "payroll") t.earned += r.total;
    if (r.kind === "advance") t.advance += r.total;
    if (r.kind === "payment") t.paid += r.total;
    totals.set(r.currency, t);
  }
  return totals;
}
