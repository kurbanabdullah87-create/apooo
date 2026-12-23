import { describe, expect, it } from "vitest";
import { classifyCommand, completionReport, similarJobEstimate } from "./assistant-planning";

describe("local assistant planning", () => {
  it("recognizes Turkish inflections and small spelling errors", () => {
    expect(classifyCommand("Bu ay giderlerimi göster")).toBe("finance");
    expect(classifyCommand("ekipmanlarımın bakim durumu")).toBe("equipment");
    expect(classifyCommand("randevu takvimi")).toBe("attendance");
    expect(classifyCommand("musterılerimi listele")).toBe("customers");
    expect(classifyCommand("gideri göster")).toBe("finance");
    expect(classifyCommand("ekipmn")).toBe("equipment");
  });

  it("keeps follow-up notes separate from completed work", () => {
    const report = completionReport("İş raporu: Kontrol tamamlandı. Parça gerekli.");
    expect(report.completed).toEqual(["Kontrol tamamlandı."]);
    expect(report.followUp).toEqual(["Parça gerekli."]);
  });

  it("requires three completed comparable prices", () => {
    const rows = [100, 200, 300].map((price) => ({ status: "Tamamlandı", title: "Bahçe bakımı", price }));
    expect(similarJobEstimate("Bahçe bakımı", rows)?.count).toBe(3);
    expect(similarJobEstimate("Bahçe bakımı", rows.slice(0, 2))).toBeNull();
  });
});
