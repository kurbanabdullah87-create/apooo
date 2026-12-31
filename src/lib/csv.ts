export function buildSafeCsv(rows: string[][], delimiter = ";") {
  const escapeCell = (input: string) => {
    let value = String(input);
    // Spreadsheet apps may evaluate formulas after whitespace/control prefixes.
    if (/^[\t\r=+@-]/.test(value) || /^[\u0000-\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]*[=+@-]/.test(value)) value = `'${value}`;
    return `"${value.replaceAll('"', '""')}"`;
  };
  return `\uFEFF${rows.map((row) => row.map(escapeCell).join(delimiter)).join("\r\n")}`;
}
