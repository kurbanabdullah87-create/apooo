import { describe, expect, it } from "vitest";
import { audienceOverrides, canShowWorkspacePath, featureAudience } from "./workspace-audiences";

describe("hesap türü görünürlüğü", () => {
  it("ayrı ve ortak özellikleri alt yollarda da uygular", () => {
    expect(canShowWorkspacePath("/teklif", "usta")).toBe(true);
    expect(canShowWorkspacePath("/teklif/123", "isveren")).toBe(false);
    expect(canShowWorkspacePath("/yevmiye", "usta")).toBe(false);
    expect(canShowWorkspacePath("/yevmiye", "isveren")).toBe(true);
    expect(canShowWorkspacePath("/cari/123", "usta")).toBe(true);
    expect(canShowWorkspacePath("/cari/123", "isveren")).toBe(true);
  });
  it("yönetici seçimini uygular ve geçersiz değerleri yok sayar", () => {
    const overrides = audienceOverrides({ "/teklif": "ortak", "/banka": "usta", "/panel": "isveren", "/stok": "bad" });
    expect(overrides).toEqual({ "/teklif": "ortak", "/banka": "usta" });
    expect(featureAudience("/banka", overrides)).toBe("usta");
    expect(canShowWorkspacePath("/teklif", "isveren", overrides)).toBe(true);
    expect(canShowWorkspacePath("/ayarlar", "usta", overrides)).toBe(true);
  });
});
