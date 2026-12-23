export function receiptLines(text: string) {
  return text
    .split(/\r?\n/)
    .slice(0, 300)
    .flatMap((line) => {
      const match = line
        .trim()
        .match(
          /^(.{1,100}?)\s+[*₺]?\s*(\d+(?:[. ]\d{3})*(?:,\d{2})|\d+(?:,\d{3})*\.\d{2})\s*(?:TL|₺|TRY)?$/i,
        );
      if (!match) return [];
      const amount = Number(match[2]!.replace(/[,. ](?=\d{3}\b)/g, "").replace(",", "."));
      return Number.isSafeInteger(Math.round(amount * 100)) && amount > 0
        ? [{ label: match[1]!, amount }]
        : [];
    });
}
export function receiptTotal(text: string) {
  const rows = receiptLines(text);
  const total = rows
    .filter((r) =>
      /^(?:genel\s*toplam|toplam|ödenecek(?: tutar)?|grand total|total)\s*[:*]?$/iu.test(r.label),
    )
    .at(-1);
  return total ?? (rows.length === 1 ? rows[0] : undefined);
}
