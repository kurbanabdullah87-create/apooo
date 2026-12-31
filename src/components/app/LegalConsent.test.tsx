import { describe, expect, it } from "vitest";
import { legalStatusSchema } from "@/lib/legal-consent";
import { LEGAL_DOCUMENTS, LEGAL_VERSION } from "@/lib/legal-documents";
describe("legal documents and status", () => {
  it("requires all server flags and has versioned bilingual notices", () => {
    expect(legalStatusSchema.safeParse({ terms: true, privacy: true, analytics: false, gemini: false }).success).toBe(true);
    expect(legalStatusSchema.safeParse({ terms: true }).success).toBe(false);
    expect(LEGAL_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}(?:-\d+)?$/);
    for (const doc of Object.values(LEGAL_DOCUMENTS)) {
      expect(doc.tr.sections.length).toBeGreaterThan(0);
      expect(doc.en.sections.length).toBeGreaterThan(0);
    }
  });
});
