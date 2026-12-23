import { it, expect, vi, afterEach } from "vitest";
import { webcrypto } from "node:crypto";
import { Blob } from "node:buffer";
import { tools, result, cuts, groupTotals } from "./tools";
import { encode, decode, entries, merge, type Entry } from "./archive";

afterEach(() => {
  vi.unstubAllGlobals();
});
const row: Entry = {
  name: "Şantiye",
  values: { note: "çelik" },
  day: "2025-04-01",
  updated_at: "2025-04-01T09:00:00.000Z",
  is_deleted: false,
  tool: 1,
  id: "5f162bfa-3699-4628-970c-71c65f0af881",
};
it("restores Turkish text and rejects a different password", async () => {
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("Blob", Blob);
  const bytes = await (await encode([row], "correct horse battery")).arrayBuffer();
  expect(await decode(bytes, "correct horse battery")).toEqual([row]);
  await expect(decode(bytes, "unrelated password")).rejects.toThrow();
}, 15000);
it("keeps newer tombstones even on repeated restore", () => {
  const deleted = { ...row, is_deleted: true, updated_at: "2025-04-02T09:00:00.000Z" };
  expect(merge(merge([row], [deleted]), [row])).toEqual([deleted]);
  expect(entries.safeParse([{ ...row, image: "https://invalid.example/" }]).success).toBe(false);
});
it("counts the saw kerf between pieces and rejects impossible cuts", () => {
  expect(cuts(100, 2, "49, 49, 20")).toEqual([
    { parts: [49, 49], left: 0 },
    { parts: [20], left: 80 },
  ]);
  expect(cuts(20, 1, "21")).toEqual([]);
  expect(cuts(20, -1, "2")).toEqual([]);
});
it("combines daily cash flows in date order", () => {
  expect(
    groupTotals([
      { key: "02", value: 12 },
      { key: "01", value: 1 },
      { key: "02", value: -13 },
    ]),
  ).toEqual([
    ["01", 1],
    ["02", -1],
  ]);
});
it.each(tools)("$id · $name has unique bilingual fields and validates input", (tool) => {
  expect(tools.filter((t) => t.id === tool.id)).toHaveLength(1);
  expect(new Set(tool.fields).size).toBe(tool.fields.length);
  expect(tool.fields.every((k) => k.split("/").length === 2)).toBe(true);
  const values = Object.fromEntries(tool.fields.map((k) => [k, "1"]));
  expect(result(tool, values)).not.toBeNull();
  for (const f of tool.fields.filter((k) => /^[#%]/.test(k)))
    expect(result(tool, { ...values, [f]: "-1" })).toBeNull();
});
it.each<[number, number[], number | null]>([
  [4, [100, 7, 300], 3],
  [4, [0, 7, 300], null],
  [5, [700, 400, 10], 40],
  [8, [400, 101], null],
  [11, [6], null],
  [13, [400, 100, 80], 220],
  [17, [2, 100, 30, 10], 220],
  [18, [1000, 35, 100], 250],
  [22, [4, 3, 10], 120],
  [27, [5, 6], null],
  [28, [1200, 25, 10], 910],
  [29, [10, 4, 6], 8],
  [32, [20, 15], null],
  [40, [200, 120], 440],
  [41, [0], null],
  [43, [2, 12, 18], 36],
])("calculation %i (%j)", (id, nums, expected) => {
  const tool = tools.find((t) => t.id === id)!;
  const values = Object.fromEntries(
    tool.fields.filter((k) => /^[#%]/.test(k)).map((k, i) => [k, String(nums[i])]),
  );
  expect(result(tool, values)).toBe(expected);
});
