import { describe, expect, it } from "vitest";
import { historicalPrice, scheduledCashFlow, searchAmount } from "./business-insights";
import { reportAppearance } from "./report-appearance";

describe("business insights", () => {
  it("uses completed comparable TRY jobs and the median", () => {
    const jobs = [
      { payload: { title: "Banyo montaj", status: "Tamamlandı", price: 100 } },
      { payload: { title: "Banyo tadilat", status: "Tamamlandı", price: 300 } },
      { payload: { title: "Banyo montaj", status: "Tamamlandı", price: 900, currency: "USD" } },
      { payload: { title: "Banyo montaj", status: "Bekliyor", price: 800 } },
    ];
    expect(historicalPrice("Banyo", jobs)).toEqual({ count: 2, low: 100, high: 300, median: 200, materialMedian: null });
    expect(historicalPrice("Elektrik", jobs)).toBeNull();
  });
  it("only counts outstanding scheduled amounts in range", () => {
    const rows = [
      { debt_id: "a", amount: 100, paid_amount: 25, due_on: "2026-12-10" },
      { debt_id: "b", amount: 40, paid_amount: 0, due_on: "2026-12-12" },
      { debt_id: "a", amount: 100, paid_amount: 100, due_on: "2026-12-12" },
      { debt_id: "b", amount: 20, paid_amount: 0, due_on: "2027-01-10" },
    ];
    expect(scheduledCashFlow(rows, [{ id: "a", direction: "receivable" }, { id: "b", direction: "payable" }], "2026-12-01", "2026-12-31"))
      .toEqual({ incoming: 75, outgoing: 40, net: 35, count: 2 });
  });
  it("recognizes Turkish amounts and leaves text untouched", () => {
    expect(searchAmount("₺1.250,50")).toBe(1250.5);
    expect(searchAmount("1.250")).toBe(1250);
    expect(searchAmount("montaj")).toBeNull();
  });
  it("uses distinct report palettes", () => {
    expect(reportAppearance("Garanti belgesi").accent).not.toBe(reportAppearance("Cari ekstre").accent);
  });
});
