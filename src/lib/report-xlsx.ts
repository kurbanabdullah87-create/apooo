import { protectMixedCurrencyTotals } from "./report-template";
import type { ReportSpec } from "./report-template";
import { reportAppearance } from "./report-appearance";

const enc = new TextEncoder();
// eslint-disable-next-line no-control-regex
const esc = (v: unknown) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const col = (n: number): string => n < 26 ? String.fromCharCode(65 + n) : col(Math.floor(n / 26) - 1) + col(n % 26);
const ref = (c: number, r: number) => col(c) + r;
const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
type Kind = NonNullable<ReportSpec["columns"][number]["kind"]>;
type Cell = { value: unknown; style: number; kind?: Kind; formula?: string };
type Grid = Map<number, Map<number, Cell>>;
const put = (g: Grid, c: number, r: number, value: unknown, style = 0, kind?: Kind, formula?: string) => {
  const row = g.get(r) ?? new Map<number, Cell>();
  row.set(c, { value, style, ...(kind ? { kind } : {}), ...(formula ? { formula } : {}) });
  g.set(r, row);
};
function dateNumber(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const date = new Date(s + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== s) return null;
  return (date.getTime() - Date.UTC(1899, 11, 30)) / 86400000;
}
function cell(c: number, r: number, x: Cell) {
  const address = ref(c, r);
  let value = x.value, style = x.style;
  if (x.kind === "date" && typeof value === "string") {
    const n = dateNumber(value);
    if (n !== null) { value = n; style = style === 9 ? 13 : 8; }
  }
  if (x.kind === "money") style = style >= 14 ? style : style === 9 ? 11 : 7;
  if (x.kind === "number" && style === 0) style = 12;
  const attrs = ' r="' + address + '" s="' + style + '"';
  if (x.formula) return "<c" + attrs + "><f>" + esc(x.formula) + "</f><v>" +
    (typeof value === "number" && Number.isFinite(value) ? value : 0) + "</v></c>";
  if (typeof value === "number" && Number.isFinite(value)) return "<c" + attrs + "><v>" + value + "</v></c>";
  return '<c' + attrs + ' t="inlineStr"><is><t xml:space="preserve">' + esc(value) + "</t></is></c>";
}
function block(g: Grid, c: number, r: number, end: number, value: unknown, style: number, merges: string[]) {
  for (let i = c; i <= end; i++) put(g, i, r, i === c ? value : "", style);
  if (end > c) merges.push(ref(c, r) + ":" + ref(end, r));
}
function sheet(g: Grid, widths: number[], merges: string[], freeze = 0, filter?: string, bars?: string, landscape = false, drawing = false) {
  const rows = [...g].sort((a, b) => a[0] - b[0]).map(([r, cells]) => {
    const h = r === 2 ? 32 : r === 3 ? 25 : r === 4 ? 24 : 21;
    return '<row r="' + r + '" ht="' + h + '" customHeight="1">' +
      [...cells].sort((a, b) => a[0] - b[0]).map(([c, x]) => cell(c, r, x)).join("") + "</row>";
  }).join("");
  return xml + '<worksheet xmlns="' + ns + '" xmlns:r="' + rel + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    '<sheetViews><sheetView showGridLines="0" workbookViewId="0">' +
    (freeze ? '<pane ySplit="' + freeze + '" topLeftCell="A' + (freeze + 1) + '" activePane="bottomLeft" state="frozen"/>' : "") +
    "</sheetView></sheetViews><sheetFormatPr defaultRowHeight=\"21\"/><cols>" +
    widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join("") +
    "</cols><sheetData>" + rows + "</sheetData>" + (filter ? '<autoFilter ref="' + filter + '"/>' : "") +
    (merges.length ? '<mergeCells count="' + merges.length + '">' + merges.map(m => '<mergeCell ref="' + m + '"/>').join("") + "</mergeCells>" : "") +
    (bars ? '<conditionalFormatting sqref="' + bars + '"><cfRule type="dataBar" priority="1"><dataBar><cfvo type="num" val="0"/><cfvo type="max"/><color rgb="FF247A91"/></dataBar></cfRule></conditionalFormatting>' : "") +
    '<printOptions horizontalCentered="1"/><pageMargins left="0.55" right="0.55" top="0.65" bottom="0.65" header="0.25" footer="0.25"/>' +
    '<pageSetup paperSize="9" orientation="' + (landscape ? "landscape" : "portrait") + '" fitToWidth="1" fitToHeight="0"/>' +
    '<headerFooter><oddFooter>&amp;LYevmiyelerim&amp;R&amp;P / &amp;N</oddFooter></headerFooter>' +
    (drawing ? '<drawing r:id="rId1"/>' : "") + "</worksheet>";
}
const styles = xml + '<styleSheet xmlns="' + ns + '">' +
  '<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00;[Red](#,##0.00)"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts>' +
  '<fonts count="4"><font><sz val="10"/><name val="Arial"/><color rgb="FF20364A"/></font>' +
  '<font><b/><sz val="20"/><name val="Arial"/><color rgb="FFFFFFFF"/></font>' +
  '<font><b/><sz val="11"/><name val="Arial"/><color rgb="FFFFFFFF"/></font>' +
  '<font><b/><sz val="16"/><name val="Arial"/><color rgb="FF102B44"/></font></fonts>' +
  '<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  ["102B44", "247A91", "DFF2EF", "FCEBDD", "EDF3F7"].map(c => '<fill><patternFill patternType="solid"><fgColor rgb="FF' + c + '"/><bgColor indexed="64"/></patternFill></fill>').join("") +
  '</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="19">' + [
    [0,0,0],[0,1,2],[0,2,3],[0,2,2],[0,3,4],[0,3,5],[0,0,6],
    [164,0,0],[165,0,0],[0,3,4],[0,3,6],[164,3,4],[2,0,0],[165,3,4],
    [164,3,4],[164,3,5],[164,1,2],[2,3,4],[2,1,2]
  ].map(([n,f,l]) => '<xf numFmtId="' + n + '" fontId="' + f + '" fillId="' + l + '" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>').join("") +
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

// Stored ZIP entries keep the exporter dependency-free and work in browsers and Android WebViews.
function zip(files: Record<string, string>): Blob {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const header = (size: number) => { const b = new Uint8Array(size); return [b, new DataView(b.buffer)] as const; };
  const chunks: ArrayBuffer[] = [], central: ArrayBuffer[] = []; let offset = 0, directorySize = 0, count = 0;
  const append = (to: ArrayBuffer[], b: Uint8Array) => { const copy = new Uint8Array(b.length); copy.set(b); to.push(copy.buffer); };
  for (const [name, data] of Object.entries(files)) {
    const n = enc.encode(name), b = enc.encode(data), sum = crc(b);
    const [h, v] = header(30); v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true);
    v.setUint32(14, sum, true); v.setUint32(18, b.length, true); v.setUint32(22, b.length, true); v.setUint16(26, n.length, true);
    append(chunks, h); append(chunks, n); append(chunks, b);
    const [ch, cv] = header(46); cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint32(16, sum, true); cv.setUint32(20, b.length, true); cv.setUint32(24, b.length, true); cv.setUint16(28, n.length, true); cv.setUint32(42, offset, true);
    append(central, ch); append(central, n); directorySize += 46 + n.length; offset += 30 + n.length + b.length; count++;
  }
  const [end, ev] = header(22); ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, count, true); ev.setUint16(10, count, true);
  ev.setUint32(12, directorySize, true); ev.setUint32(16, offset, true); append(central, end);
  return new Blob([...chunks, ...central], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export function buildReportXlsx(report: ReportSpec): Blob {
  report = protectMixedCurrencyTotals(report);
  const summary: Grid = new Map(), detail: Grid = new Map(), analysis: Grid = new Map();
  const sm: string[] = [], dm: string[] = [], am: string[] = [];
  const count = report.rows.length, end = Math.max(6, count + 5), lastCol = Math.max(0, report.columns.length - 1);
  block(summary, 0, 2, 8, report.business.name, 1, sm);
  block(summary, 0, 3, 8, report.title, 1, sm);
  block(summary, 0, 4, 8, [report.number, report.date, report.period, report.unit].filter(Boolean).join("  |  "), 2, sm);
  report.summary.slice(0, 4).forEach((item, i) => {
    const c = i * 2, index = item.detailColumn, column = index === undefined ? undefined : report.columns[index];
    block(summary, c, 6, c + 1, item.label, [3, 4, 5, 3][i] ?? 3, sm);
    block(summary, c, 7, c + 1, item.value, [10, 10, 10, 9][i] ?? 10, sm);
    let formula: string | undefined;
    if (index !== undefined && column?.aggregate === "sum") formula = "SUM(Detay!" + col(index) + "6:" + col(index) + end + ")";
    if (index !== undefined && column?.aggregate === "last") formula = "Detay!" + ref(index, end);
    put(summary, c, 7, item.value, item.kind === "money" ? [14,15,14,16][i] ?? 14 : i === 3 ? 18 : 17, item.kind, formula);
  });
  block(summary, 0, 10, 8, "BELGE BİLGİLERİ", 2, sm);
  const meta = [["İşletme", report.business.name], ["Belge no", report.number], ["Tarih", report.date], ["Dönem", report.period],
    ["Telefon", report.business.phone], ["Adres", report.business.address], ["Vergi no", report.business.taxNo],
    [report.subject?.label ?? "", report.subject?.name], ["Açıklama", report.subject?.detail], ["İşlem sayısı", count]];
  meta.filter(([, v]) => v !== undefined && v !== null && v !== "").forEach(([label, value], i) => {
    put(summary, 0, 11 + i, label, i % 2 ? 6 : 0); block(summary, 1, 11 + i, 8, value, i % 2 ? 6 : 0, sm);
  });
  block(detail, 0, 1, lastCol, report.title, 1, dm);
  block(detail, 0, 3, lastCol, [report.business.name, report.number, report.unit].filter(Boolean).join("  |  "), 2, dm);
  report.columns.forEach((c, i) => put(detail, i, 5, c.label, 3));
  report.rows.forEach((row, i) => report.columns.forEach((c, j) => put(detail, j, i + 6, row[j], i % 2 ? 6 : 0, c.kind)));
  const totalRow = count + 6;
  if (report.totals) report.columns.forEach((c, i) => {
    const formula = c.aggregate === "sum" ? "SUM(" + col(i) + "6:" + col(i) + end + ")" :
      c.aggregate === "last" && count ? col(i) + end : undefined;
    put(detail, i, totalRow, report.totals?.[i], 9, c.kind, formula);
  });
  const group = report.groupBy, sums = report.columns.map((c, i) => ({ c, i })).filter(x => x.c.aggregate === "sum");
  const groups = group === undefined ? [] : [...new Set(report.rows.map(row => String(row[group] ?? "")))];
  block(analysis, 0, 1, Math.max(2, sums.length + 1), "DÖNEM VE KATEGORİ ANALİZİ", 1, am);
  block(analysis, 0, 3, Math.max(2, sums.length + 1), report.title, 2, am);
  put(analysis, 0, 5, group === undefined ? "Gösterge" : report.columns[group]?.label ?? "Grup", 3);
  put(analysis, 1, 5, "Kayıt #", 3);
  sums.forEach(({ c }, i) => put(analysis, i + 2, 5, c.label, 3));
  groups.forEach((key, i) => {
    const r = i + 6; put(analysis, 0, r, key, i % 2 ? 6 : 0);
    put(analysis, 1, r, report.rows.filter(row => String(row[group!] ?? "") === key).length, 12, "number",
      "COUNTIF(Detay!" + col(group!) + "6:" + col(group!) + end + ",A" + r + ")");
    sums.forEach(({ c, i: j }, k) => {
      const value = report.rows.filter(row => String(row[group!] ?? "") === key).reduce((n, row) => n + (typeof row[j] === "number" ? row[j] as number : 0), 0);
      put(analysis, k + 2, r, value, 7, c.kind, "SUMIF(Detay!" + col(group!) + "6:" + col(group!) + end + ",A" + r + ",Detay!" + col(j) + "6:" + col(j) + end + ")");
    });
  });
  if (group === undefined) {
    put(analysis, 0, 6, "Toplam kayıt"); put(analysis, 1, 6, count, 12, "number", "COUNTA(Detay!A6:A" + end + ")");
    sums.forEach(({ c, i }, k) => { put(analysis, 0, 7 + k, c.label); put(analysis, 1, 7 + k, report.totals?.[i] ?? 0, 7, c.kind, "SUM(Detay!" + col(i) + "6:" + col(i) + end + ")"); });
  }
  const chart = group !== undefined && groups.length > 0;
  if (chart) block(summary, 0, 22, 8, "DAĞILIM ANALİZİ", 2, sm);
  const files: Record<string, string> = {};
  files["[Content_Types].xml"] = xml + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    [1,2,3].map(i => '<Override PartName="/xl/worksheets/sheet' + i + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("") +
    (chart ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>' : "") + "</Types>";
  const relationships = "http://schemas.openxmlformats.org/package/2006/relationships";
  files["_rels/.rels"] = xml + '<Relationships xmlns="' + relationships + '"><Relationship Id="rId1" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>';
  files["xl/workbook.xml"] = xml + '<workbook xmlns="' + ns + '" xmlns:r="' + rel + '"><bookViews><workbookView activeTab="0"/></bookViews><sheets>' +
    ["Özet","Detay","Analiz"].map((n,i) => '<sheet name="' + n + '" sheetId="' + (i+1) + '" r:id="rId' + (i+1) + '"/>').join("") +
    '</sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="1">Detay!$1:$5</definedName></definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';
  files["xl/_rels/workbook.xml.rels"] = xml + '<Relationships xmlns="' + relationships + '">' +
    [1,2,3].map(i => '<Relationship Id="rId' + i + '" Type="' + rel + '/worksheet" Target="worksheets/sheet' + i + '.xml"/>').join("") +
    '<Relationship Id="rId4" Type="' + rel + '/styles" Target="styles.xml"/></Relationships>';
  const appearance = reportAppearance(report.title);
  files["xl/styles.xml"] = styles.replaceAll("102B44", appearance.ink).replaceAll("247A91", appearance.accent).replaceAll("DFF2EF", appearance.pale).replaceAll("FCEBDD", appearance.warm);
  files["xl/worksheets/sheet1.xml"] = sheet(summary, Array(9).fill(18), sm, 0, undefined, undefined, false, chart);
  files["xl/worksheets/sheet2.xml"] = sheet(detail, report.columns.map(c => Math.max(12, c.width * 0.7)), dm, 5, "A5:" + ref(lastCol, end), undefined, report.columns.length > 6);
  files["xl/worksheets/sheet3.xml"] = sheet(analysis, Array(Math.max(3, sums.length + 2)).fill(21), am, 5, undefined,
    groups.length && sums.length ? "C6:" + ref(sums.length + 1, groups.length + 5) : undefined);
  if (chart) {
    const drawingNs = "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing";
    const art = "http://schemas.openxmlformats.org/drawingml/2006/main";
    const charts = "http://schemas.openxmlformats.org/drawingml/2006/chart";
    const chartRel = (type: string, target: string) => xml + '<Relationships xmlns="' + relationships +
      '"><Relationship Id="rId1" Type="' + rel + "/" + type + '" Target="' + target + '"/></Relationships>';
    files["xl/worksheets/_rels/sheet1.xml.rels"] = chartRel("drawing", "../drawings/drawing1.xml");
    files["xl/drawings/_rels/drawing1.xml.rels"] = chartRel("chart", "../charts/chart1.xml");
    const marker = (tag: string, c: number, r: number) => "<xdr:" + tag + "><xdr:col>" + c +
      "</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>" + r + "</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:" + tag + ">";
    files["xl/drawings/drawing1.xml"] = xml + '<xdr:wsDr xmlns:xdr="' + drawingNs + '" xmlns:a="' + art + '" xmlns:c="' + charts + '" xmlns:r="' + rel + '">' +
      "<xdr:twoCellAnchor>" + marker("from", 0, 22) + marker("to", 9, 38) +
      '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="1" name="Dağılım"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>' +
      '<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="' + charts +
      '"><c:chart r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>';
    const series = (sums.length ? sums.slice(0, 3).map(({ c }, i) => ({ label: c.label, column: i + 2 })) :
      [{ label: "Kayıt #", column: 1 }]).map(({ label, column }, i) => {
      const letter = col(column), color = ["BD552B", "087F78", "247A91"][i]!;
      return "<c:ser><c:idx val=\"" + i + "\"/><c:order val=\"" + i + "\"/><c:tx><c:v>" + esc(label) + "</c:v></c:tx>" +
        '<c:spPr><a:solidFill><a:srgbClr val="' + color + '"/></a:solidFill></c:spPr>' +
        '<c:cat><c:strRef><c:f>Analiz!$A$6:$A$' + (groups.length + 5) + "</c:f><c:strCache><c:ptCount val=\"" + groups.length + "\"/>" +
        groups.map((g,j) => '<c:pt idx="' + j + '"><c:v>' + esc(g) + "</c:v></c:pt>").join("") + "</c:strCache></c:strRef></c:cat>" +
        "<c:val><c:numRef><c:f>Analiz!$" + letter + "$6:$" + letter + "$" + (groups.length + 5) +
        "</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val=\"" + groups.length + "\"/>" +
        groups.map((g, j) => '<c:pt idx="' + j + '"><c:v>' +
          (column === 1 ? report.rows.filter(row => String(row[group!] ?? "") === g).length :
            report.rows.filter(row => String(row[group!] ?? "") === g).reduce((n, row) =>
              n + (typeof row[sums[column - 2]!.i] === "number" ? row[sums[column - 2]!.i] as number : 0), 0)) +
          "</c:v></c:pt>").join("") + "</c:numCache></c:numRef></c:val></c:ser>";
    }).join("");
    files["xl/charts/chart1.xml"] = xml + '<c:chartSpace xmlns:c="' + charts + '" xmlns:a="' + art + '" xmlns:r="' + rel + '">' +
      '<c:chart><c:plotArea><c:layout/><c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>' + series +
      '<c:axId val="1"/><c:axId val="2"/></c:barChart>' +
      '<c:catAx><c:axId val="1"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="b"/><c:tickLblPos val="nextTo"/><c:crossAx val="2"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/></c:catAx>' +
      '<c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="l"/><c:majorGridlines/><c:tickLblPos val="nextTo"/><c:crossAx val="1"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>' +
      '</c:plotArea><c:legend><c:legendPos val="b"/><c:layout/></c:legend><c:plotVisOnly val="1"/></c:chart></c:chartSpace>';
  }
  return zip(files);
}
