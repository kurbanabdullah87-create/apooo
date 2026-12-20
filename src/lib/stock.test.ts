import { describe, expect, it } from "vitest";
import { isCriticalStock, stockBalance } from "@/lib/stock";

describe("stock balance", () => {
  const item = { id: "p1", payload: { initial_stock: 5, critical_stock: 2 } };

  it("adds incoming and subtracts outgoing stock only for the selected item", () => {
    const movements = [
      { payload: { item_id: "p1", operation: "in", quantity: 3 } },
      { payload: { item_id: "p1", operation: "out", quantity: 4 } },
      { payload: { item_id: "p2", operation: "out", quantity: 50 } },
    ];
    expect(stockBalance(item, movements)).toBe(4);
    expect(isCriticalStock(item, movements)).toBe(false);
  });

  it("flags stock at or below the configured minimum", () => {
    expect(
      isCriticalStock(item, [{ payload: { item_id: "p1", operation: "out", quantity: 3 } }]),
    ).toBe(true);
  });
});
