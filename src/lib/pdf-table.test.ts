import { describe, expect, it, vi } from "vitest";
import { jsPDF } from "jspdf";
import { drawPdfTable } from "./pdf-table";

describe("PDF table", () => {
  it("shows whole counts without money decimals", () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const text = vi.spyOn(doc, "text");
    drawPdfTable(doc, { x: 14, y: 20, text: value => value,
      columns: [{ header: "Kayıt", width: 60, align: "right" }], rows: [[3]] });
    expect(text.mock.calls.some(call => call[0] === "3")).toBe(true);
    expect(text.mock.calls.some(call => call[0] === "3,00")).toBe(false);
  });
  it("repeats the header while splitting long rows across pages", () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const text = vi.spyOn(doc, "text");
    drawPdfTable(doc, { x: 14, y: 20, text: value => value,
      columns: [{ header: "Açıklama", width: 85 }],
      rows: Array.from({ length: 200 }, (_, index) => [`${index + 1} · Çalışma açıklaması ve ölçüm ayrıntıları `.repeat(3)]) });
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    expect(text.mock.calls.filter(call => call[0] === "Açıklama")).toHaveLength(doc.getNumberOfPages());
  });
});
