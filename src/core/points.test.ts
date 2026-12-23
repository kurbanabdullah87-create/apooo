import { it, expect } from "vitest";
import { measure, closest, parseMarks } from "./points";
const segment = (x: number) => ({ mode: "line", text: "", a: { x: 0, y: 0 }, b: { x, y: 0 } });
it("requires a non-trivial reference", () => {
  expect(measure([segment(5), segment(15)], 4)).toBeNull();
  expect(measure([segment(30), segment(60)], 4)).toBe(8);
});
it("compares the supplied palette only", () => {
  expect(closest([253, 20, 18], "A #010203\nB #ff0011")).toBe("B");
  expect(closest([253, 20, 18], "bad")).toBeUndefined();
});
it("ignores broken drawings", () => {
  expect(parseMarks("[null]")).toEqual([]);
  expect(parseMarks(JSON.stringify([segment(42)]))).toHaveLength(1);
});
