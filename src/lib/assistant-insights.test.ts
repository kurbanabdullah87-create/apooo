import { describe, expect, it } from "vitest";
import { cashStress, contractGaps, duplicateAmounts, materialSuggestions, priorityJobs, searchNotes } from "./assistant-insights";

describe("assistant insights", () => {
  it("flags identical dated amounts without changing rows", () => {
    expect(duplicateAmounts([{ amount: 50, occurred_on: "2026-01-01" }, { amount: 50, occurred_on: "2026-01-01" }])[0]?.count).toBe(2);
  });
  it("ranks overdue open jobs and searches notes", () => {
    const rows = [{ title: "Bahçe", notes: "Sulama", date: "2026-01-01", status: "Bekliyor" }, { title: "Boya", date: "2026-02-01", status: "Tamamlandı" }];
    expect(priorityJobs(rows, "2026-01-02")).toHaveLength(1);
    expect(searchNotes("sulama", rows)[0]?.title).toBe("Bahçe");
  });
  it("provides transparent local suggestions and scenarios", () => {
    expect(materialSuggestions("Boya işi")).toContain("Boya");
    expect(contractGaps("Fiyat 100 TL")).toEqual(["Süre", "Kapsam"]);
    expect(cashStress(1000, 500, 30)).toEqual({ income: 700, net: 200 });
  });
});
