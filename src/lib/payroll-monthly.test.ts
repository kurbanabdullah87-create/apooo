import { describe, expect, it } from "vitest";
import { monthlyPayroll, monthlyPayrollTotals } from "./payroll-monthly";
import type { WorkRecord } from "./work";

const row = (id: string, worker: string, kind: WorkRecord["kind"], payload: WorkRecord["payload"]): WorkRecord => ({
  id, owner_id: "usta", worker_id: worker, team_id: "usta", kind, payload, created_at: "2026-12-01",
});
describe("kişiye özel aylık yevmiye", () => {
  it("çalışanları, ayları ve para birimlerini ayırır", () => {
    const data = {
      payroll: [row("1", "mert", "payroll", { date: "2026-12-10", days: 1, rate: 1000, currency: "TRY" }),
        row("2", "ali", "payroll", { date: "2026-12-10", days: 1, rate: 2000 }),
        row("3", "mert", "payroll", { date: "2027-01-01", days: 1, rate: 900 })],
      advance: [row("4", "mert", "advance", { date: "2026-12-11", amount: 100, currency: "TRY" })],
      payment: [row("5", "mert", "payment", { date: "2026-12-12", amount: 20, currency: "EUR" })],
    };
    const mert = monthlyPayroll(data, "mert", "2026-12");
    expect(mert.map(r => r.id)).toEqual(["1", "4", "5"]);
    expect(monthlyPayrollTotals(mert).get("TRY")).toMatchObject({ earned: 1000, advance: 100, remaining: 900 });
    expect(monthlyPayrollTotals(mert).get("EUR")).toMatchObject({ paid: 20, remaining: -20 });
    expect(monthlyPayroll(data, "ali", "2026-12").map(r => r.id)).toEqual(["2"]);
  });
  it("sonraki ay ödenen tutarı seçilen yevmiye dönemine işler", () => {
    const data = {
      payroll: [row("1", "mert", "payroll", { date: "2026-12-10", rate: 1000, days: 1 })],
      advance: [],
      payment: [row("2", "mert", "payment", { date: "2027-01-05", payroll_month: "2026-12", amount: 750 })],
    };
    expect(monthlyPayrollTotals(monthlyPayroll(data, "mert", "2026-12")).get("TRY")?.remaining).toBe(250);
    expect(monthlyPayroll(data, "mert", "2027-01")).toHaveLength(0);
  });
});
