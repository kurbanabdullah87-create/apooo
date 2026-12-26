import type { jsPDF } from "jspdf";
import { drawDocumentHeading } from "./pdf-layout";
import { drawPdfTable, finishPdfTables, setPdfFont } from "./pdf-table";
import { buildSafeCsv } from "./csv";
import { reportAppearance } from "./report-appearance";

type Value = string | number | null | undefined;
export type ReportColumn = { label: string; width: number; kind?: "text" | "number" | "money" | "date"; aggregate?: "sum" | "last" };
export type ReportSpec = {
  title: string; number: string; date: string; period?: string;
  business: { name: string; phone?: string | null; address?: string | null; taxNo?: string | null; logo?: string | null };
  subject?: { label: string; name: string; detail?: string };
  unit?: string;
  breakdown?: { label: string; value: number; color: string }[];
  summary: { label: string; value: Value; kind?: ReportColumn["kind"]; detailColumn?: number }[];
  groupBy?: number;
  columns: ReportColumn[]; rows: Value[][]; totals?: Value[]; signatures?: string[];
  locale?: string;
};

function display(value: Value, kind: ReportColumn["kind"], locale: string) {
  if (value == null) return "";
  if (typeof value === "number" && (kind === "money" || kind === "number"))
    return new Intl.NumberFormat(locale, { minimumFractionDigits: kind === "money" ? 2 : 0, maximumFractionDigits: 2 }).format(value);
  if (kind === "date" && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(value + "T12:00:00Z");
    if (!Number.isNaN(d.getTime())) return new Intl.DateTimeFormat(locale, { timeZone: "UTC" }).format(d);
  }
  return String(value);
}

export function protectMixedCurrencyTotals(report: ReportSpec): ReportSpec {
  const currencyIndex = report.columns.findIndex(column =>
    /^(para birimi|döviz|currency|currency code)$/i.test(column.label.trim()));
  if (currencyIndex < 0) return report;
  const currencies = new Set(report.rows
    .filter(row => report.columns.some((column, index) => column.kind === "money" && typeof row[index] === "number" && row[index] !== 0))
    .map(row => String(row[currencyIndex] ?? "").trim().toUpperCase()));
  if (currencies.size < 2 && !currencies.has("")) return report;
  return {
    ...report,
    columns: report.columns.map(column => {
      if (column.kind !== "money") return column;
      const { aggregate, ...safeColumn } = column;
      return safeColumn;
    }),
    summary: report.summary.map(item => {
      if (item.kind !== "money") return item;
      const { detailColumn, ...safeItem } = item;
      return { ...safeItem, value: "—" };
    }),
    ...(report.totals ? { totals: report.totals.map((value, index) =>
      report.columns[index]?.kind === "money" ? "—" : value) } : {}),
  };
}

export function drawReportPdf(doc: jsPDF, report: ReportSpec, text: (value: string) => string) {
  const appearance = reportAppearance(report.title);
  report = protectMixedCurrencyTotals(report);
  const locale = report.locale ?? "tr-TR";
  let y = drawDocumentHeading(doc, { business: report.business, title: report.title, number: report.number,
    date: report.date, period: report.period }, text);
  const pageWidth = doc.internal.pageSize.getWidth();
  const width = pageWidth - 28;
  if (report.subject) {
    const subject = report.subject;
    setPdfFont(doc, "bold"); doc.setFontSize(12);
    const names = doc.splitTextToSize(text(subject.name), width - 10) as string[];
    setPdfFont(doc, "normal"); doc.setFontSize(9);
    const details = subject.detail ? doc.splitTextToSize(text(subject.detail), width - 10) as string[] : [];
    const height = 10 + names.length * 5 + details.length * 4;
    doc.setFillColor("#f4f6f8"); doc.setDrawColor("#dce4ec");
    doc.roundedRect(14, y, width, height, 2, 2, "FD");
    doc.setFillColor("#" + appearance.accent); doc.rect(14, y + 2, 1, height - 4, "F");
    doc.setTextColor("#475569"); doc.setFontSize(8); doc.text(text(subject.label), 19, y + 5);
    setPdfFont(doc, "bold"); doc.setFontSize(12); doc.setTextColor("#23354b"); doc.text(names, 19, y + 11);
    setPdfFont(doc, "normal"); doc.setFontSize(9);
    if (details.length) doc.text(details, 19, y + 11 + names.length * 5);
    y += height + 5;
  }
  const cards = report.summary.slice(0, 4);
  const tones = ["#" + appearance.accent, "#bd552b", "#137b70", "#" + appearance.ink];
  if (y + 38 > doc.internal.pageSize.getHeight() - 21) { doc.addPage(); y = 18; }
  setPdfFont(doc, "bold"); doc.setFontSize(12); doc.setTextColor("#142b45");
  doc.text(text("Yönetim özeti"), 14, y + 4);
  if (report.unit) {
    setPdfFont(doc, "normal"); doc.setFontSize(9); doc.setTextColor("#526579");
    doc.text(text("Birim: " + report.unit), pageWidth - 14, y + 4, { align: "right" });
  }
  y += 9;
  const gap = 3;
  const cardWidth = cards.length ? (width - gap * (cards.length - 1)) / cards.length : 0;
  for (const [i, card] of cards.entries()) {
    const x = 14 + i * (cardWidth + gap);
    doc.setFillColor(i === cards.length - 1 ? "#" + appearance.ink : "#f1f5f8");
    doc.setDrawColor("#dce4ec");
    doc.roundedRect(x, y, cardWidth, 21, 1.5, 1.5, "FD");
    doc.setFillColor(tones[i] ?? "#286c89"); doc.rect(x + 3, y + 2.5, 14, 1.4, "F");
    setPdfFont(doc, "normal"); doc.setFontSize(8);
    doc.setTextColor(i === cards.length - 1 ? "#dce6ef" : "#475569");
    doc.text(text(card.label), x + 3, y + 9);
    setPdfFont(doc, "bold"); doc.setFontSize(11);
    doc.setTextColor(i === cards.length - 1 ? "#ffffff" : "#23354b");
    const value = text(display(card.value, card.kind, locale));
    const measured = doc.getTextWidth(value);
    if (measured > cardWidth - 6) doc.setFontSize(Math.max(5, 11 * (cardWidth - 6) / measured));
    doc.text(value, x + cardWidth - 3, y + 16, { align: "right" });
  }
  if (cards.length) y += 27;
  if (report.breakdown?.length) {
    const parts = report.breakdown.filter(part => Number.isFinite(part.value) && part.value > 0);
    const total = parts.reduce((sum, part) => sum + part.value, 0);
    if (total > 0) {
      if (y + 22 > doc.internal.pageSize.getHeight() - 21) { doc.addPage(); y = 18; }
      setPdfFont(doc, "bold"); doc.setFontSize(10); doc.setTextColor("#142b45");
      doc.text(text("Hareket dağılımı"), 14, y + 4);
      let offset = 14;
      for (const part of parts) {
        const segment = width * part.value / total;
        doc.setFillColor(part.color); doc.rect(offset, y + 7, segment, 3, "F"); offset += segment;
      }
      setPdfFont(doc, "normal"); doc.setFontSize(8); doc.setTextColor("#475569");
      const legend = parts.map(part => part.label + " %" + Math.round(part.value / total * 100)).join("     |     ");
      doc.text(text(legend), 14, y + 15);
      y += 21;
    }
  }
  if (y + 18 > doc.internal.pageSize.getHeight() - 21) { doc.addPage(); y = 18; }
  setPdfFont(doc, "bold"); doc.setFontSize(12); doc.setTextColor("#142b45");
  doc.text(text("İşlem detayları"), 14, y + 4);
  setPdfFont(doc, "normal"); doc.setFontSize(9); doc.setTextColor("#526579");
  doc.text(text(report.rows.length + " kayıt"), pageWidth - 14, y + 4, { align: "right" });
  y += 9;
  const sumWidth = report.columns.reduce((sum, col) => sum + col.width, 0);
  const rows = report.rows.map(row => report.columns.map((col, i) => display(row[i], col.kind, locale)));
  if (report.totals) rows.push(report.columns.map((col, i) => display(report.totals?.[i], col.kind, locale)));
  y = drawPdfTable(doc, { x: 14, y, text, professional: true, totalRows: report.totals ? 1 : 0,
    columns: report.columns.map(col => ({ header: col.label, width: width * col.width / sumWidth,
      align: col.kind === "money" || col.kind === "number" ? "right" as const : "left" as const })), rows });
  if (report.signatures?.length) {
    if (y + 28 > doc.internal.pageSize.getHeight() - 21) { doc.addPage(); y = 18; }
    const cell = width / report.signatures.length;
    setPdfFont(doc, "normal"); doc.setFontSize(9); doc.setTextColor("#334155");
    report.signatures.forEach((label, i) => {
      const x = 14 + i * cell;
      doc.setDrawColor("#94a3b8"); doc.line(x + 3, y + 17, x + cell - 3, y + 17);
      doc.text(text(label), x + cell / 2, y + 22, { align: "center" });
    });
  }
  finishPdfTables(doc, text, [report.business.name, report.business.phone, report.business.address].filter(Boolean).join(" · "));
}

function escapeMarkup(value: unknown) {
// eslint-disable-next-line no-control-regex
  return String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}
function metadata(report: ReportSpec) {
  return [["Belge no", report.number], ["Tarih", report.date], ["Dönem", report.period],
    ["Telefon", report.business.phone], ["Adres", report.business.address], ["Vergi no", report.business.taxNo]]
    .filter((item): item is [string, string] => Boolean(item[1]));
}
export function renderReportHtml(report: ReportSpec) {
  report = protectMixedCurrencyTotals(report);
  const e = escapeMarkup, locale = report.locale ?? "tr-TR";
  const numeric = (col: ReportColumn) => col.kind === "number" || col.kind === "money" ? ' class="number"' : "";
  const row = (values: Value[]) => "<tr>" + report.columns.map((col, i) =>
    "<td" + numeric(col) + ">" + e(display(values[i], col.kind, locale)) + "</td>").join("") + "</tr>";
  // Only embedded image data is accepted in standalone documents.
  const logo = report.business.logo && /^data:image\/(png|jpeg);base64,[a-z0-9+/=]+$/i.test(report.business.logo)
    ? '<img alt="" src="' + e(report.business.logo) + '">' : "";
  const appearance = reportAppearance(report.title);
  return '<!doctype html><html lang="' + e(locale.split("-")[0]) + '"><head><meta charset="utf-8"><style>html body header,html body th{background:#' + appearance.ink + '}html body header{border-color:#' + appearance.accent + '}html body .card{border-top-color:#' + appearance.accent + ';background:#' + appearance.pale + '}</style><title>' + e(report.title) +
    '</title><style>body{font:14px system-ui,sans-serif;color:#23354b;margin:24px}header{background:#23354b;color:white;padding:20px;border-bottom:4px solid #e58a36;border-radius:8px}header img{width:48px;height:48px;object-fit:contain;float:right;background:white}h1{font-size:24px;margin:6px 0} .meta,.cards{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0}.card{background:#f4f6f8;border:1px solid #dce4ec;padding:12px;flex:1;min-width:100px;border-top:3px solid #e58a36}.card strong{display:block;font-size:18px}table{border-collapse:collapse;width:100%;table-layout:fixed}th{background:#23354b;color:white;text-align:left}td,th{padding:8px;border:1px solid #dce4ec;overflow-wrap:anywhere}tbody tr:nth-child(even){background:#f1f5f9}.number{text-align:right;font-variant-numeric:tabular-nums}tfoot{background:#fce7d2;font-weight:bold}footer{border-top:1px solid #dce4ec;margin-top:24px;padding-top:8px;color:#475569}@page{size:A4;margin:14mm;@bottom-right{content:counter(page) " / " counter(pages)}}@media print{body{margin:0}thead{display:table-header-group}tr,.card{break-inside:avoid}header,th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>' +
    '<header>' + logo + e(report.business.name) + '<h1>' + e(report.title) + '</h1></header><div class="meta">' +
    metadata(report).map(([label, value]) => "<span>" + e(label) + ": " + e(value) + "</span>").join("") + '</div><div class="cards">' +
    (report.subject ? '<div class="card">' + e(report.subject.label) + "<strong>" + e(report.subject.name) + "</strong>" + e(report.subject.detail) + "</div>" : "") +
    report.summary.map(c => '<div class="card">' + e(c.label) + "<strong>" + e(display(c.value, c.kind, locale)) + "</strong></div>").join("") +
    '</div><table><thead><tr>' + report.columns.map(c => "<th>" + e(c.label) + "</th>").join("") + '</tr></thead><tbody>' +
    report.rows.map(row).join("") + '</tbody>' + (report.totals ? "<tfoot>" + row(report.totals) + "</tfoot>" : "") +
    '</table>' + (report.signatures ?? []).map(s => "<p>" + e(s) + " ____________________</p>").join("") +
    "<footer>" + e([report.business.name, report.business.phone, report.business.address].filter(Boolean).join(" · ")) + "</footer></body></html>";
}

export function renderReportCsv(report: ReportSpec) {
  report = protectMixedCurrencyTotals(report);
  const locale = report.locale ?? "tr-TR";
  const rows: string[][] = [[report.title], ...metadata(report).map(([k, v]) => [k, v]),
    ...(report.subject ? [[report.subject.label, report.subject.name, report.subject.detail ?? ""]] : []),
    ...report.summary.map(c => [c.label, display(c.value, c.kind, locale)]), [],
    report.columns.map(c => c.label),
    ...report.rows.map(row => report.columns.map((col, i) => display(row[i], col.kind, locale)))];
  if (report.totals) rows.push(report.columns.map((col, i) => display(report.totals?.[i], col.kind, locale)));
  return buildSafeCsv(rows, ";");
}

export function renderReportSpreadsheet(report: ReportSpec) {
  report = protectMixedCurrencyTotals(report);
  const e = escapeMarkup;
  const cell = (value: Value, style = "Text", kind?: ReportColumn["kind"]) => {
    if (typeof value === "number" && Number.isFinite(value) && (kind === "number" || kind === "money"))
      return '<Cell ss:StyleID="' + (kind === "money" ? "Money" : "Number") + '"><Data ss:Type="Number">' + value + "</Data></Cell>";
    if (kind === "date" && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value))
      return '<Cell ss:StyleID="Date"><Data ss:Type="DateTime">' + e(value) + "T00:00:00.000</Data></Cell>";
    return '<Cell ss:StyleID="' + style + '"><Data ss:Type="String">' + e(value) + "</Data></Cell>";
  };
  const row = (cells: string[]) => "<Row>" + cells.join("") + "</Row>";
  const options = '<WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><FreezePanes/><FrozenNoSplit/><SplitHorizontal>1</SplitHorizontal><TopRowBottomPane>1</TopRowBottomPane><PageSetup><Layout x:Orientation="Landscape"/></PageSetup><FitToPage/></WorksheetOptions>';
  const summary = row([cell(report.title, "Header")]) + row([cell(report.business.name)]) +
    metadata(report).map(([k, v]) => row([cell(k), cell(v)])).join("") +
    (report.subject ? row([cell(report.subject.label), cell(report.subject.name), cell(report.subject.detail)]) : "") +
    report.summary.map(c => row([cell(c.label), cell(c.value, "Text", c.kind)])).join("");
  const detail = row(report.columns.map(c => cell(c.label, "Header"))) +
    report.rows.map(r => row(report.columns.map((c, i) => cell(r[i], "Text", c.kind)))).join("") +
    (report.totals ? row(report.columns.map((c, i) => cell(report.totals?.[i], "Total", c.kind))) : "");
  const widths = report.columns.map(c => '<Column ss:Width="' + Math.max(65, c.width * 3) + '"/>').join("");
  return '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>' +
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet" xmlns:x="urn:schemas-microsoft-com:office:excel">' +
    '<Styles><Style ss:ID="Text"><Alignment ss:Vertical="Top" ss:WrapText="1"/></Style><Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#23354B" ss:Pattern="Solid"/></Style>' +
    '<Style ss:ID="Money"><NumberFormat ss:Format="#,##0.00"/></Style><Style ss:ID="Number"><NumberFormat ss:Format="#,##0.##"/></Style>' +
    '<Style ss:ID="Date"><NumberFormat ss:Format="yyyy-mm-dd"/></Style><Style ss:ID="Total"><Font ss:Bold="1"/><Interior ss:Color="#FCE7D2" ss:Pattern="Solid"/></Style></Styles>' +
    '<Worksheet ss:Name="Özet"><Table><Column ss:Width="150"/><Column ss:Width="220"/>' + summary + '</Table></Worksheet>' +
    '<Worksheet ss:Name="Detay"><Table>' + widths + detail + '</Table>' + options + '</Worksheet></Workbook>';
}
