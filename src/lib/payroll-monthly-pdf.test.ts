import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { buildMonthlyPayrollPdf } from "./payroll-monthly-pdf";
import type { PayrollLine } from "./payroll-monthly";

describe("aylık yevmiye PDF", () => {
  it("Türkçe metinli uzun kayıt listesi için PDF üretir", async () => {
    vi.stubGlobal("fetch", async (path: string) => {
      const file = await readFile("public" + path);
      return new Response(Uint8Array.from(file).buffer);
    });
    try {
      const rows: PayrollLine[] = Array.from({ length: 90 }, (_, i) => ({
        id: String(i), date: "2026-12-10", kind: "payroll", amount: 1000,
        currency: "TRY", description: "Şantiye çalışması ve ölçüm", days: 1, overtime: 0,
      }));
      const pdf = await buildMonthlyPayrollPdf("Mert Şen", "Usta İşyeri", "2026-12", rows);
      expect(pdf.type).toBe("application/pdf");
      expect(pdf.size).toBeGreaterThan(10000);
    } finally { vi.unstubAllGlobals(); }
  });
});
