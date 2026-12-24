import { describe, expect, it } from "vitest";
import { findAppointmentConflict } from "./appointment-conflicts";

describe("appointment conflicts", () => {
  const rows = [{ id: "a", payload: { date: "2026-12-23", time: "09:00", status: "Bekliyor" } }];
  it("blocks overlapping appointments and permits adjacent ones", () => {
    expect(findAppointmentConflict(rows, { date: "2026-12-23", time: "09:30" })?.id).toBe("a");
    expect(findAppointmentConflict(rows, { date: "2026-12-23", time: "10:00" })).toBeUndefined();
  });
  it("ignores the appointment being edited", () => {
    expect(findAppointmentConflict(rows, rows[0]!.payload, "a")).toBeUndefined();
  });
});
