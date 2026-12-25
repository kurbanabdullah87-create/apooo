import { describe, expect, it } from "vitest";
import { monthlyContribution, parseSavingsAmount, savingsBalance, savingsProgress } from "./savings-goals";

describe("birikim hedefleri", () => {
  it("tutarı kuruş olarak doğrular ve ilerlemeyi sınırlar", () => {
    expect(parseSavingsAmount("123,45")).toBe(12345);
    expect(parseSavingsAmount("-1")).toBeNull();
    expect(parseSavingsAmount("0")).toBeNull();
    expect(savingsProgress(10000, 12000)).toBe(100);
  });
});
describe("aylık katkı önerisi", () => {
  it("kalan tutarı mevcut ay dahil böler ve yukarı yuvarlar", () => {
    expect(monthlyContribution(10000, 0, "2026-03-01", "2026-01-15")).toBe(3334);
    expect(monthlyContribution(10000, 12000, "2026-03-01", "2026-01-15")).toBe(0);
  });
});
describe("kumbarada hareketler", () => {
  it("yalnız hedefin yatırma ve çekmelerini hesaplar", () => {
    expect(savingsBalance("a", [
      { goalId: "a", amountMinor: 10000, direction: "deposit" },
      { goalId: "a", amountMinor: 2500, direction: "withdraw" },
      { goalId: "b", amountMinor: 9000, direction: "deposit" },
    ])).toBe(7500);
  });
});
