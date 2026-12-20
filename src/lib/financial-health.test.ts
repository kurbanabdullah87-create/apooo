import { describe, expect, it } from "vitest";
import { financialHealthScore } from "@/lib/financial-health";

describe("financial health score", () => {
  it("clamps inputs and returns a bounded score", () => {
    const result = financialHealthScore({
      reserveDays: 60,
      debtToIncomePercent: 10,
      overduePercent: 12,
      expenseStabilityPercent: 88,
      savingsPercent: 25,
    });
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.components.reserve).toBe(100);
  });

  it("gives no more than three actionable recommendations", () => {
    const result = financialHealthScore({
      reserveDays: 0,
      debtToIncomePercent: 80,
      overduePercent: 100,
      expenseStabilityPercent: 5,
      savingsPercent: 0,
    });
    expect(result.score).toBe(1);
    expect(result.advice).toHaveLength(3);
  });
});
