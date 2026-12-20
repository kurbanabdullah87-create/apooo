import { describe, expect, it } from "vitest";
import { dueOccurrences, monthlyRecurringAmount, nextRecurringDate } from "@/lib/recurring";

describe("recurring schedule", () => {
  it("keeps month-end dates valid and clamps leap-day yearly dates", () => {
    expect(nextRecurringDate("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(nextRecurringDate("2024-02-29", "yearly")).toBe("2025-02-28");
  });

  it("finds missed due periods and estimates monthly fixed load", () => {
    expect(dueOccurrences("2026-10-01", "monthly", 1, "2026-12-20").count).toBe(3);
    expect(monthlyRecurringAmount(5200, "weekly")).toBe(22533.33);
  });
});
