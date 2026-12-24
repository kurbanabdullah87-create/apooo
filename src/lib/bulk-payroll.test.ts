import { expect, it } from "vitest";
import { planBulkPayroll } from "./bulk-payroll";
import type { WorkRecord } from "./work";
const workplace: WorkRecord = { id: "w", owner_id: "a", team_id: "a", kind: "workplace", created_at: "2026-01-01", payload: { name: "Atölye", rate: 800, daily_hours: 8, pay_type: "daily" } };
it("plans multiple days and employees without duplicating existing records", () => {
  const existing: WorkRecord[] = [{ ...workplace, id: "p", kind: "payroll", owner_id: "a", payload: { date: "2026-01-01", workplace_id: "w" } }];
  const rows = planBulkPayroll(["a", "b"], "2026-01-01", "2026-01-02", workplace, existing);
  expect(rows).toHaveLength(3);
  expect(rows[0]?.payload.rate).toBe(800);
});
it("rejects invalid and excessively long ranges", () => {
  expect(() => planBulkPayroll(["a"], "2026-02-01", "2026-01-01", workplace, [])).toThrow();
  expect(() => planBulkPayroll(["a"], "2026-01-01", "2026-03-01", workplace, [])).toThrow();
});
