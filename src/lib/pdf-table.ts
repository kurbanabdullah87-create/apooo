import type { jsPDF } from "jspdf";

type PdfText = (value: string) => string;
type Column = { header: string; width: number; align?: "left" | "center" | "right"; currency?: string };
type Cell = string | number | null | undefined;

export function formatPdfMoney(value: number, currency = "TRY") {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(value);
}

export function setPdfFont(doc: jsPDF, style: "normal" | "bold") {
  doc.setFont(doc.getFontList().DejaVu?.includes(style) ? "DejaVu" : "helvetica", style);
}

export function drawPdfTable(doc: jsPDF, options: {
  x: number;
  y: number;
  columns: readonly Column[];
  rows: readonly (readonly Cell[])[];
  text: PdfText;
  title?: string;
  professional?: boolean;
  totalRows?: number;
}) {
  const { x, columns, rows, text, title, professional = true, totalRows = 0 } = options;
  const width = columns.reduce((total, column) => total + column.width, 0);
  const bottom = doc.internal.pageSize.getHeight() - 21;
  const top = 18;
  const padding = 2;
  const lineHeight = 4;
  const cellHeight = (lines: number) => lines * lineHeight + padding * 2;
  let y = options.y;

  function wrap(value: Cell, column: Column): string[] {
    const display = typeof value === "number" && column.currency
      ? formatPdfMoney(value, column.currency)
      : professional && typeof value === "number"
        ? new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
        : String(value ?? "—");
    return doc.splitTextToSize(text(display), column.width - padding * 2);
  }

  function paint(cells: string[][], height: number, header: boolean, striped: boolean, total = false) {
    doc.setFillColor(header ? "#102b44" : total ? "#dff2ef" : striped ? "#edf3f7" : "#ffffff");
    if (total) setPdfFont(doc, "bold");
    doc.setDrawColor("#dce4ec");
    doc.setLineWidth(0.15);
    doc.rect(x, y, width, height, "FD");
    doc.setTextColor(header ? "#ffffff" : "#223042");
    let left = x;
    for (const [index, column] of columns.entries()) {
      const align = column.align ?? "left";
      const position = align === "right" ? left + column.width - padding
        : align === "center" ? left + column.width / 2 : left + padding;
      for (const [line, value] of (cells[index] ?? []).entries()) {
        doc.text(value, position, y + padding + 3 + line * lineHeight, { align });
      }
      left += column.width;
    }
    y += height;
  }

  setPdfFont(doc, "bold");
  doc.setFontSize(professional ? 9 : 8);
  const headers = columns.map((column) => wrap(column.header, column));
  const headerHeight = cellHeight(Math.max(1, ...headers.map((lines) => lines.length)));
  doc.setFontSize(professional ? 9 : 10);
  const titleLines = title ? doc.splitTextToSize(text(title), width) as string[] : [];
  const headingHeight = titleLines.length ? titleLines.length * 4 + 3 : 0;
  function header() {
    setPdfFont(doc, "bold");
    doc.setTextColor("#23354b");
    if (title) {
      doc.setFontSize(10);
      doc.text(titleLines, x, y + 4);
      y += headingHeight;
    }
    doc.setFontSize(professional ? 9 : 8);
    paint(headers, headerHeight, true, false);
    setPdfFont(doc, "normal");
  }
  function nextPage() {
    doc.addPage();
    y = top;
    header();
  }

  if (y + headingHeight + headerHeight + cellHeight(1) > bottom) nextPage();
  else header();

  const maxLines = Math.floor((bottom - top - headingHeight - headerHeight - padding * 2) / lineHeight);
  for (const [index, row] of rows.entries()) {
    const cells = columns.map((column, position) => wrap(row[position], column));
    const length = Math.max(1, ...cells.map((lines) => lines.length));
    const freshPageY = top + headingHeight + headerHeight;
    if (cellHeight(Math.min(length, maxLines)) > bottom - y && y !== freshPageY) nextPage();
    for (let start = 0; start < length;) {
      const fit = Math.floor((bottom - y - padding * 2) / lineHeight);
      if (fit < 1) {
        nextPage();
        continue;
      }
      const size = Math.min(length - start, fit);
      paint(cells.map((lines) => lines.slice(start, start + size)), cellHeight(size), false, index % 2 === 1, index >= rows.length - totalRows);
      if (totalRows) setPdfFont(doc, "normal");
      start += size;
    }
  }
  return y;
}

export function finishPdfTables(doc: jsPDF, text: PdfText, note?: string) {
  const pages = doc.getNumberOfPages();
  const created = new Date().toLocaleString("tr-TR");
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    const bottom = doc.internal.pageSize.getHeight();
    const right = doc.internal.pageSize.getWidth() - 15;
    setPdfFont(doc, "normal");
    doc.setFontSize(8);
    doc.setTextColor("#556277");
    doc.setDrawColor("#dce4ec");
    doc.line(15, bottom - 16, right, bottom - 16);
    if (note) {
      doc.setFontSize(7);
      const lines = doc.splitTextToSize(text(note), right - 15) as string[];
      doc.text(lines.slice(0, 2), 15, bottom - 13);
      doc.setFontSize(8);
    }
    doc.text(text("Oluşturulma: " + created), 15, bottom - 6);
    doc.text(text("Sayfa " + page + " / " + pages), right, bottom - 6, { align: "right" });
  }
}
