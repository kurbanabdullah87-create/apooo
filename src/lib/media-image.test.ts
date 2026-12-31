import { describe, expect, it } from "vitest";
import { fitImageDimensions } from "./media-image";

describe("image dimensions", () => {
  it("preserves aspect ratio without enlarging small images", () => {
    expect(fitImageDimensions(4000, 3000)).toEqual({ width: 2200, height: 1650 });
    expect(fitImageDimensions(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitImageDimensions(3000, 4000)).toEqual({ width: 1650, height: 2200 });
  });
  it("rejects invalid dimensions", () => {
    expect(() => fitImageDimensions(0, 100)).toThrow();
    expect(() => fitImageDimensions(Infinity, 100)).toThrow();
  });
});
