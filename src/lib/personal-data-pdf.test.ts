import { expect, it } from "vitest";
import { personalDataSections } from "./personal-data-pdf";

it("lays out personal records by section without dumping the JSON document", () => {
  const sections = personalDataSections({
    account: { email: "usta@example.com", profile: { username: "Usta" } },
    workRecords: [{ id: "job-1", payload: { title: "Banyo onarımı", rate: 1250 } }],
    customers: [],
  });
  expect(sections.find((section) => section.title === "Hesap")?.lines).toContain(
    "E-posta · usta@example.com",
  );
  expect(sections.find((section) => section.title === "İş ve çalışma kayıtları")?.lines).toContain(
    "  Başlık · Banyo onarımı",
  );
  expect(sections.find((section) => section.title === "Müşteriler")?.count).toBe(0);
  expect(sections.flatMap((section) => section.lines).join("\n")).not.toContain('"workRecords"');
});
