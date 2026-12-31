import { describe, expect, it } from "vitest";
import { paymentRows, paymentTotals, type ApprenticePayment } from "./apprentice-payments";

describe("çırak ödemeleri", () => {
  it("ayı filtreler, avans ve ödemeyi düşmek için para birimlerini ayırır", () => {
    const records: ApprenticePayment[] = [
      { id: "1", kind: "payroll", payload: { date: "2026-12-01", days: 2, rate: 500, currency: "TRY" }, created_at: "2026-12-01" },
      { id: "2", kind: "advance", payload: { date: "2026-12-02", amount: 100, currency: "TRY" }, created_at: "2026-12-02" },
      { id: "3", kind: "payment", payload: { date: "2026-12-03", amount: 20, currency: "EUR" }, created_at: "2026-12-03" },
      { id: "4", kind: "payment", payload: { date: "2026-11-03", amount: 900 }, created_at: "2026-11-03" },
    ];
    const rows = paymentRows(records, "2026-12");
    expect(rows).toHaveLength(3);
    expect(paymentTotals(rows).get("TRY")).toEqual({ earned: 1000, advance: 100, paid: 0 });
    expect(paymentTotals(rows).get("EUR")).toEqual({ earned: 0, advance: 0, paid: 20 });
  });
});
