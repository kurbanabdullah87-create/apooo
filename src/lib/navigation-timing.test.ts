import { describe, expect, it } from "vitest";
import { appendNavigationTiming } from "./navigation-timing";

describe("navigation timing history", () => {
  it("keeps the latest 20 durations in milliseconds", () => {
    const previous = Array.from({ length: 20 }, (_, index) => index);
    expect(appendNavigationTiming(previous, 25.6)).toEqual([...previous.slice(1), 26]);
  });

  it("ignores invalid durations", () => {
    expect(appendNavigationTiming([10, -1, Number.NaN], Number.POSITIVE_INFINITY)).toEqual([10]);
  });
});
