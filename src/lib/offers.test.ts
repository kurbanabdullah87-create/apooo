import { describe, expect, it } from "vitest";
import { calculateOffer, offerConversionRate } from "@/lib/offers";

describe("offer calculations", () => {
  it("calculates discount and VAT over the discounted subtotal", () => {
    expect(
      calculateOffer([{ description: "İşçilik", quantity: 2, unitPrice: 500 }], 20, 100),
    ).toEqual({ subtotal: 1000, discount: 100, vat: 180, total: 1080 });
  });

  it("caps discount at subtotal and reports accepted conversion", () => {
    expect(
      calculateOffer([{ description: "Malzeme", quantity: 1, unitPrice: 50 }], 0, 80).total,
    ).toBe(0);
    expect(
      offerConversionRate([
        { status: "Onaylandı" },
        { status: "Reddedildi" },
        { status: "Taslak" },
      ]),
    ).toBe(50);
  });
});
