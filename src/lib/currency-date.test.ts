import { afterEach, describe, expect, it, vi } from "vitest";
import { getLiveCurrencyRates, isValidRateDate } from "./currency.functions";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("kur tarihi", () => {
  it("gelecek ve geçersiz tarihleri reddeder", () => {
    expect(isValidRateDate("2026-12-27", "2026-12-27")).toBe(true);
    expect(isValidRateDate("2026-12-28", "2026-12-27")).toBe(false);
    expect(isValidRateDate("2026-02-30", "2026-12-27")).toBe(false);
    expect(isValidRateDate(undefined, "2026-12-27")).toBe(false);
  });

  it("gelecek tarihli sağlayıcı verisini kaydetmez", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ quote: "TRY", rate: 1, date: "9999-01-01" }],
    }));
    await expect(getLiveCurrencyRates()).rejects.toThrow();
    expect(localStorage.getItem("saha.market-rates.v2")).toBeNull();
  });
});
