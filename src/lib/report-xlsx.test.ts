import { describe, expect, it } from "vitest";
import { buildReportXlsx } from "./report-xlsx";
import type { ReportSpec } from "./report-template";
import { protectMixedCurrencyTotals } from "./report-template";

const report: ReportSpec = {
  title:"Cari & ekstre", number:"EK-1", date:"2026-12-24", business:{name:"İşletme"},
  summary:[{label:"Borç",value:12,kind:"money",detailColumn:2}],
  columns:[{label:"Tarih",width:20,kind:"date"},{label:"Yöntem",width:25},
    {label:"Borç",width:25,kind:"money",aggregate:"sum"}],
  rows:[["2026-12-01","=1+1",12],["2026-12-02","Nakit",0]],totals:["","Toplam",12],groupBy:1
};
async function entries(blob: Blob) {
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
  const bytes = new Uint8Array(buffer), view = new DataView(bytes.buffer), decoder = new TextDecoder();
  const files: Record<string,string> = {}; let offset = 0;
  while (view.getUint32(offset,true) === 0x04034b50) {
    const size = view.getUint32(offset+18,true), nameSize = view.getUint16(offset+26,true), extra = view.getUint16(offset+28,true);
    const name = decoder.decode(bytes.slice(offset+30,offset+30+nameSize));
    const start = offset+30+nameSize+extra;
    files[name] = decoder.decode(bytes.slice(start,start+size)); offset = start+size;
  }
  return files;
}
describe("report workbook", () => {
  it("does not sum different currencies", () => {
    const mixed = protectMixedCurrencyTotals({ ...report,
      columns: [{ label: "Para Birimi", width: 18 }, { label: "Tutar", width: 24, kind: "money", aggregate: "sum" }],
      rows: [["TRY", 100], ["USD", 20]], totals: ["Toplam", 120],
      summary: [{ label: "Toplam", value: 120, kind: "money" }],
    });
    expect(mixed.columns[1]?.aggregate).toBeUndefined();
    expect(mixed.totals?.[1]).toBe("—");
    expect(mixed.summary[0]?.value).toBe("—");
  });
  it("does not write a mixed-currency SUM formula to the workbook", async () => {
    const files = await entries(buildReportXlsx({ ...report,
      columns: [{ label: "Para Birimi", width: 18 }, { label: "Tutar", width: 24, kind: "money", aggregate: "sum" }],
      rows: [["TRY", 100], ["USD", 20]], totals: ["Toplam", 120],
      summary: [{ label: "Toplam", value: 120, kind: "money", detailColumn: 1 }],
    }));
    expect(files["xl/worksheets/sheet2.xml"]).not.toContain("SUM(B6:B7)");
    expect(files["xl/worksheets/sheet1.xml"]).not.toContain("SUM(Detay!B6:B7)");
  });
  it("does not assume a currency for an unlabelled amount", () => {
    const columns: ReportSpec["columns"] = [{ label: "Para Birimi", width: 18 }, { label: "Tutar", width: 24, kind: "money", aggregate: "sum" }];
    const safe = protectMixedCurrencyTotals({ ...report, columns, rows: [["TRY", 100], ["", 20]], totals: ["Toplam", 120] });
    expect(safe.totals?.[1]).toBe("—");
    expect(safe.columns[1]?.aggregate).toBeUndefined();
  });
  it("exports typed cells, safe text, formulas and a chart", async () => {
    const files = await entries(buildReportXlsx(report));
    expect(files["xl/workbook.xml"]).toContain('name="Özet"');
    expect(files["xl/worksheets/sheet2.xml"]).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1');
    expect(files["xl/worksheets/sheet2.xml"]).toContain("<f>SUM(C6:C7)</f>");
    expect(files["xl/worksheets/sheet2.xml"]).toContain('s="8"><v>');
    expect(files["xl/worksheets/sheet1.xml"]).toContain('<drawing r:id="rId1"/>');
    expect(files["xl/charts/chart1.xml"]).toContain("Analiz!$A$6:$A$7");
    expect(files["xl/worksheets/sheet3.xml"]).toContain("SUMIF");
  });
  it("handles an empty report without a broken chart", async () => {
    const files = await entries(buildReportXlsx({...report,rows:[],totals:["","",0]}));
    expect(files["xl/charts/chart1.xml"]).toBeUndefined();
    expect(files["xl/worksheets/sheet2.xml"]).toContain("A5:C6");
  });
});
