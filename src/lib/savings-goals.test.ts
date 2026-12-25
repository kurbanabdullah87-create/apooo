import { describe, expect, it } from "vitest";
import { emergencyFundTarget, formatSavingsUnit, monthlyContribution, parseSavingsAmount, reachedSavingsGoal, roundupSavings, savingsBalance, savingsProgress } from "./savings-goals";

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
describe("hedef rozeti ve altın", () => {
  it("hedefe ulaşıldıktan sonraki çekmede rozeti korur", () => {
    expect(reachedSavingsGoal("a", 100, [
      { goalId: "a", amountMinor: 60, direction: "withdraw", createdAt: "2026-02-02" },
      { goalId: "a", amountMinor: 100, direction: "deposit", createdAt: "2026-02-01" },
    ])).toBe(true);
  });
  it("altını para birimine çevirmeden gram olarak gösterir", () => {
    expect(formatSavingsUnit(125, "XAU_GRAM")).toBe("1,25 g altın");
  });
});
describe("yuvarlama ve acil fon", () => {
  it("tam sınıra gelen harcamada ek tutar oluşturmaz", () => {
    expect(roundupSavings(1234, 1000)).toBe(766);
    expect(roundupSavings(2000, 1000)).toBe(0);
  });
  it("acil fonu üç ila altı aylık gider üzerinden hesaplar", () => {
    expect(emergencyFundTarget(12345, 3)).toBe(37035);
    expect(emergencyFundTarget(12345, 6)).toBe(74070);
    expect(emergencyFundTarget(12345, 2)).toBe(0);
  });
});
