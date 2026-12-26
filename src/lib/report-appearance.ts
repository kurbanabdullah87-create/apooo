export function reportAppearance(title: string) {
  const name = title.toLocaleLowerCase("tr-TR");
  if (/garanti|servis|teslim/.test(name)) return { ink: "173B37", accent: "27836F", pale: "DFF2EF", warm: "FCEBDD" };
  if (/teklif|proforma|iş raporu|metraj|sözleşme/.test(name)) return { ink: "203552", accent: "4169A1", pale: "E4EDF9", warm: "FCEBDD" };
  if (/makbuz|cari|ekstre|banka|kasa|finans|gelir|gider|yevmiye|puantaj/.test(name)) return { ink: "102B44", accent: "247A91", pale: "DFF2EF", warm: "FCEBDD" };
  return { ink: "102B44", accent: "247A91", pale: "DFF2EF", warm: "FCEBDD" };
}
