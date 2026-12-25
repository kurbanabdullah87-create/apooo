import { describe, expect, it } from "vitest";
import { moneyEvents } from "./money-events";
import type { WorkRecord } from "./work";

const record = (kind: WorkRecord["kind"], id: string, payload: WorkRecord["payload"]): WorkRecord =>
  ({ id, kind, payload, owner_id: "u", team_id: "u", created_at: "2026-01-01T00:00:00Z" });

describe("money events", () => {
  it("keeps currencies and accruals separate from cash", () => {
    const events = moneyEvents([], [], [
      record("job", "j", { price: 100, material_cost: 30, currency: "USD" }),
      record("advance", "a", { amount: 50, currency: "EUR" }),
      record("stock_movement", "s", { quantity: 2, unit_cost: 12 }),
    ]);
    expect(events.find(e => e.key === "job:j")).toMatchObject({ amount: 100, currency: "USD", effect: "record" });
    expect(events.find(e => e.key === "job-cost:j")).toMatchObject({ amount: 30, effect: "record" });
    expect(events.find(e => e.key === "advance:a")).toMatchObject({ amount: 50, currency: "EUR", effect: "cash" });
    expect(events.find(e => e.key === "stock_movement:s")).toMatchObject({ amount: 24, currency: null, effect: "record" });
  });
});
