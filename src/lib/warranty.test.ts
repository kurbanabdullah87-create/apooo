import { describe, expect, it } from "vitest";
import { warrantyDaysRemaining, warrantyEndDate } from "@/lib/warranty";

describe("warranty dates", () => {
  it("adds calendar days across a month boundary", () => {
    expect(warrantyEndDate("2026-01-30", 3)).toBe("2026-02-02");
  });

  it("counts remaining days and rejects invalid durations", () => {
    expect(warrantyDaysRemaining("2026-12-23", new Date("2026-12-20T12:00:00Z"))).toBe(3);
    expect(() => warrantyEndDate("2026-01-01", 0)).toThrow();
  });
});
