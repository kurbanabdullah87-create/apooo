import { payrollEntryAmount, type WorkRecord } from "@/lib/work";

export type PayrollMember = { id: string; username: string };
export type PayrollRecords = { payroll: WorkRecord[]; advance: WorkRecord[]; payment: WorkRecord[] };
export type PayrollLine = { id: string; date: string; kind: "payroll" | "advance" | "payment"; amount: number; currency: string; description: string; days: number; overtime: number };
export const recordMember = (row: WorkRecord) => row.worker_id || row.owner_id;
export function payrollPeriod(row: WorkRecord) {
  const assigned = row.kind !== "payroll" ? String(row.payload.payroll_month ?? "") : "";
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(assigned) ? assigned : String(row.payload.date ?? "").slice(0, 7);
}

export function monthlyPayroll(records: PayrollRecords, memberId: string, month: string): PayrollLine[] {
  return (["payroll", "advance", "payment"] as const).flatMap(kind =>
    records[kind].filter(row => recordMember(row) === memberId && payrollPeriod(row) === month)
      .map(row => ({
        id: row.id, date: String(row.payload.date), kind,
        amount: kind === "payroll" ? payrollEntryAmount(row.payload) : Math.max(0, Number(row.payload.amount) || 0),
        currency: /^[A-Z]{3}$/.test(String(row.payload.currency ?? "TRY")) ? String(row.payload.currency ?? "TRY") : "TRY",
        description: String(row.payload.workplace_name || row.payload.notes || ""),
        days: kind === "payroll" ? Number(row.payload.days ?? 1) : 0,
        overtime: kind === "payroll" ? Number(row.payload.overtime_hours ?? 0) : 0,
      }))).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function monthlyPayrollTotals(lines: PayrollLine[]) {
  const totals = new Map<string, { earned: number; advance: number; paid: number; remaining: number; days: number }>();
  for (const row of lines) {
    const t = totals.get(row.currency) ?? { earned: 0, advance: 0, paid: 0, remaining: 0, days: 0 };
    if (row.kind === "payroll") { t.earned += row.amount; t.days += row.days; }
    else if (row.kind === "advance") t.advance += row.amount;
    else t.paid += row.amount;
    t.remaining = Math.round((t.earned - t.advance - t.paid) * 100) / 100;
    totals.set(row.currency, t);
  }
  return totals;
}
