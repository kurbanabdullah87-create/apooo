import { APP_NAME } from "@/config/app";
import { toast } from "sonner";
import { saveFile } from "./file-transfer";
import { buildReportXlsx } from "./report-xlsx";
import type { ReportSpec } from "./report-template";

type Options = Partial<Pick<ReportSpec, "business" | "period" | "unit" | "summary" | "groupBy">>;
export async function downloadReportWorkbook(title: string, fileName: string, columns: ReportSpec["columns"],
  rows: ReportSpec["rows"], options: Options = {}) {
  try {
    const now = new Date();
    const date = now.toLocaleDateString("sv-SE");
    const totals = columns.map((c, i) => c.aggregate === "sum"
      ? rows.reduce<number>((sum, row) => sum + (typeof row[i] === "number" ? row[i] as number : 0), 0)
      : c.aggregate === "last" ? rows[rows.length - 1]?.[i] : "");
    const summary = options.summary ?? [
      { label: "Kayıt sayısı", value: rows.length, kind: "number" as const },
      ...columns.flatMap((c, i) => c.aggregate ? [{ label: c.label, value: totals[i],
        kind: c.kind ?? "number", detailColumn: i }] : []).slice(0, 3),
    ];
    const report: ReportSpec = { title, number: "R-" + now.getTime(), date,
      business: options.business ?? { name: APP_NAME }, columns, rows, summary, totals,
      ...(options.period ? { period: options.period } : {}),
      ...(options.unit ? { unit: options.unit } : {}),
      ...(options.groupBy === undefined ? {} : { groupBy: options.groupBy }) };
    await saveFile(buildReportXlsx(report), fileName.replace(/\.(csv|xlsx)$/i, "") + ".xlsx", true);
  } catch (error) {
    if (!(error instanceof Error && /cancel|dismiss|abort/i.test(error.message)))
      toast.error("Excel dosyası oluşturulamadı.");
  }
}
