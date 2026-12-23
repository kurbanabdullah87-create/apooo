export function buildSafeCsv(rows: string[][], delimiter = ";") {
  const escapeCell = (input: string) => {
    let value = String(input);
    // Spreadsheet apps may evaluate formulas after whitespace/control prefixes.
    if (/^[\t\r=+@-]/.test(value) || /^[\p{Cc}\p{Z}]*[=+@-]/u.test(value)) value = `'${value}`;
    return `"${value.replaceAll('"', '""')}"`;
  };
  return `\uFEFF${rows.map((row) => row.map(escapeCell).join(delimiter)).join("\r\n")}`;
}
