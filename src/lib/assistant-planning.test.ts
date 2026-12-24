import { parseAssistantEntry } from "./assistant-planning";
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

describe("confirmed assistant entry drafts", () => {
  it("parses a Turkish expense, amount and relative date without writing it", () => {
    expect(parseAssistantEntry("dün 450 lira yakıt aldım", [], "2026-01-01")).toMatchObject({
      kind: "expense", amount: 450, date: "2025-12-31", category: "yakit",
    });
  });
  it("keeps an ambiguous payment unassigned until a customer is picked", () => {
    const customers = [{ id: "a", name: "Ahmet Yılmaz" }, { id: "b", name: "Ahmet Kaya" }];
    expect(parseAssistantEntry("Ahmet'ten 3.000 tahsilat", customers, "2026-05-01")).toMatchObject({
      kind: "payment", amount: 3000, customerId: "", matches: ["a", "b"],
    });
    expect(parseAssistantEntry("Ahmet Kaya'dan 3000 tahsilat", customers, "2026-05-01")?.customerId).toBe("b");
  });
  it("does not turn questions or zero amounts into drafts", () => {
    expect(parseAssistantEntry("Bu ay 450 TL tahsilat yaptım mı?", [], "2026-05-01")).toBeNull();
    expect(parseAssistantEntry("0 lira yakıt aldım", [], "2026-05-01")).toBeNull();
  });
});
