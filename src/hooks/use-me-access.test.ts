import { describe, expect, it } from "vitest";
import { moduleIsEnabled } from "@/hooks/use-me";

describe("module access defaults", () => {
  it("allows a module with no explicit access entry", () => {
    expect(moduleIsEnabled({}, "yapay-zeka")).toBe(true);
  });

  it("honors an explicit denial and administrator access", () => {
    expect(moduleIsEnabled({ "yapay-zeka": false }, "yapay-zeka")).toBe(false);
    expect(moduleIsEnabled({ "yapay-zeka": false }, "yapay-zeka", true)).toBe(true);
  });
});
