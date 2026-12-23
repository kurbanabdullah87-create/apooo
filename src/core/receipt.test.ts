import { expect, it } from "vitest";
import { receiptTotal } from "./receipt";
it("prefers totals instead of duplicating tax or tender", () => {
  expect(
    receiptTotal("Vana 1.000,00\nKDV 200,00\nTOPLAM *1.200,00 TL\nNAKİT 1.200,00")?.amount,
  ).toBe(1200);
  expect(receiptTotal("Conta 45,25\nİşçilik 40,50")).toBeUndefined();
  expect(receiptTotal("Total 1,200.55")?.amount).toBe(1200.55);
});
