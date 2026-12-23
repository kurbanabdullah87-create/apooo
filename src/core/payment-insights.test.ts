import { expect, it } from "vitest";
import type { Tx } from "@/lib/finance";
import { paymentInsights } from "./payment-insights";

const row = (kind: Tx["kind"], amount: number, date: string): Tx => ({
  id: crypto.randomUUID(),
  customer_id: "customer",
  kind,
  amount,
  material_cost: 0,
  vat_rate: 0,
  occurred_on: date,
});

it("assigns payments to older debts and leaves insufficient history undated", () => {
  const result = paymentInsights(
    [
      row("payment", 40, "2026-01-15"),
      row("debt", 100, "2026-01-01"),
      row("debt", 80, "2026-01-10"),
    ],
    7,
    "2026-01-20",
  );
  expect(result.outstanding).toBe(140);
  expect(result.prediction).toBeNull();
  expect(result.score).toBeLessThan(50);
});

it("uses observed delays for an open invoice estimate", () => {
  const result = paymentInsights(
    [
      row("debt", 50, "2026-01-01"),
      row("payment", 50, "2026-01-10"),
      row("debt", 50, "2026-02-01"),
      row("payment", 50, "2026-02-10"),
      row("debt", 50, "2026-03-01"),
    ],
    7,
    "2026-03-02",
  );
  expect(result.prediction).toBe("2026-03-10");
  expect(result.outstanding).toBe(50);
});
