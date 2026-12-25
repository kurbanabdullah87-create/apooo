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
});
