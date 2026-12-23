import { expect, it } from "vitest";
import { jobDraft, isJobRequest, servicePriority } from "./assistant";
import { classifyCommand } from "@/lib/assistant-planning";
it("prepares a job without saving it", () => {
  const q = "yarın 9:30 yeni iş vana 2 saat 1.250 TL";
  expect(isJobRequest(q)).toBe(true);
  expect(jobDraft(q, [], "2026-12-31")).toMatchObject({
    time: "09:30",
    date: "2027-01-01",
    planned_hours: 2,
    price: 1250,
    title: "vana",
  });
});
it.each([
  ["randevu ve checklist", "work"],
  ["arıza riski", "equipment"],
  ["boş saat", "attendance"],
  ["benzer işlerden fiyat", "work"],
])("loads records for %s", (q, key) => expect(classifyCommand(q!)).toBe(key));
it("caps priority and considers history", () => {
  expect(servicePriority(1.5, 6)).toBe(100);
  expect(servicePriority(0.5, 2)).toBe(50);
  expect(servicePriority(NaN, 0)).toBeNull();
});
