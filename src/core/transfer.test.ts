import { it, expect } from "vitest";
import { inspectPacket, receipt, makePacket } from "./transfer";
it("previews a new record and excludes binary fields", () => {
  const entry = inspectPacket('YVM1 [45,"Çizim","2025-06-01",{"note":"test"}]');
  expect(makePacket({ ...entry, image: "data:image/jpeg;base64,AAAA" })).toBeNull();
  expect(inspectPacket(makePacket(entry)!).id).not.toBe(entry.id);
  expect(() => inspectPacket('YVM1 [12,"shared","2025-01-01",{}]')).toThrow();
  expect(() => inspectPacket("https://example.com")).toThrow();
});
it("removes embedded printer control sequences", () =>
  expect(receipt(["İşçi ₺\x1b"])).toBe("Isci TRY "));
