import { describe, expect, it } from "vitest";
import { findSensitiveText } from "./sensitiveText";
import { redactPII } from "./redactPII";

describe("Safari uyumlu hassas veri denetimi", () => {
  it("kart numaralarını sınırlarıyla algılar ve gizler", () => {
    expect(findSensitiveText("Kart: 4111 1111 1111 1111")).toContain("kredi kartı numarası");
    expect(redactPII("Kart: 4111 1111 1111 1111")).toBe("Kart: [NUMBER]");
  });
  it("telefonları ve çevresindeki metni koruyarak gizler", () => {
    expect(redactPII("Tel: +90 555 123 45 67.")).toBe("Tel: [PHONE].");
  });
});
