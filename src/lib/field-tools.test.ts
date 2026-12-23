import { describe, expect, it } from "vitest";
import { calendarEvent, parseDelimited } from "./field-import";
import { availableSlot, materialDeviation, quoteScenarios } from "./assistant-utilities";
import { costImpact, notificationTime, seasonalCounts } from "./assistant-routines";

describe("field tools", () => {
  it("parses quoted CSV with embedded delimiters and line breaks", () => {
    expect(parseDelimited('İş;Not\r\n"A; B";"ilk\niki"')).toEqual([["İş", "Not"], ["A; B", "ilk\niki"]]);
    expect(() => parseDelimited('A;"a')).toThrow();
  });
  it("exports valid dates and rejects invalid ones", () => {
    expect(calendarEvent("A, B", "2026-12-23", "1")).toContain("SUMMARY:A\\, B");
    expect(calendarEvent("A", "2026-02-31", "1")).toBeNull();
  });
  it("calculates local scenarios and scheduling", () => {
    expect(availableSlot(0, 100, 20, [[10, 40], [70, 90]])).toEqual([40, 60]);
    expect(materialDeviation(12, 10)).toBe(20);
    expect(quoteScenarios(100)[1]?.price).toBe(100);
    expect(costImpact(2, 100, 10)?.after).toBeCloseTo(220);
    expect(seasonalCounts([{ date: "2026-12-23" }])[11]).toBe(1);
    expect(notificationTime(new Date(2026, 11, 23, 23), 22, 8, false)?.getHours()).toBe(8);
  });
});
