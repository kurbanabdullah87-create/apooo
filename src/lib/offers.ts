export interface OfferLine {
  description: string;
  quantity: number;
  unitPrice: number;
}

export function calculateOffer(lines: OfferLine[], vatRate: number, discount: number) {
  const subtotal =
    Math.round(lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0) * 100) / 100;
  const safeDiscount = Math.min(subtotal, Math.max(0, discount));
  const taxable = subtotal - safeDiscount;
  const vat = Math.round(taxable * Math.max(0, vatRate)) / 100;
  return { subtotal, discount: safeDiscount, vat, total: Math.round((taxable + vat) * 100) / 100 };
}

export function offerConversionRate(offers: { status?: string | number | boolean | null }[]) {
  const decided = offers.filter(
    (offer) => offer.status !== "Taslak" && offer.status !== null && offer.status !== undefined,
  );
  if (!decided.length) return 0;
  return Math.round(
    (decided.filter((offer) => offer.status === "Onaylandı").length / decided.length) * 100,
  );
}
