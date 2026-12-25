import { describe, expect, it } from "vitest";
import { categoryBudget } from "./category-budget";

describe("kategori aylık bütçe", () => {
  const envelope = { category: "yakit", monthly_limit: 100, carry_over: true, created_at: "2026-01-01" };
  const expenses = [
    { category: "yakit", amount: 40, occurred_on: "2026-01-10" },
    { category: "yemek", amount: 999, occurred_on: "2026-02-10" },
    { category: "yakit", amount: 120, occurred_on: "2026-02-10" },
  ];
  it("devri ve yalnız ilgili kategoriyi hesaba katar", () => {
    expect(categoryBudget(envelope, expenses, "2026-02", 5000)).toEqual({
      available: 16000, spent: 12000, projected: 17000, remaining: -1000, over: true,
    });
  });
  it("devir kapalıyken limit aşımını belirler", () => {
    expect(categoryBudget({ ...envelope, carry_over: false }, expenses, "2026-02").over).toBe(true);
  });
});
