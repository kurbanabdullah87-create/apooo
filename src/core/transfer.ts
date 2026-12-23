import { entries, type Entry } from "./archive";
import { tools, result } from "./tools";
export function makePacket(row: Entry) {
  if (row.is_deleted || row.image || row.ink || row.after) return null;
  const value = "YVM1 " + JSON.stringify([row.tool, row.name, row.day, row.values]);
  return new TextEncoder().encode(value).length <= 1200 ? value : null;
}
export function inspectPacket(value: string): Entry {
  if (!value.startsWith("YVM1 ") || new TextEncoder().encode(value).length > 1200) throw Error();
  const [tool, name, day, values] = JSON.parse(value.slice(5));
  const spec = tools.find((t) => t.id === tool);
  if (
    !spec ||
    !values ||
    Object.keys(values).some(
      (k) =>
        ![...spec.fields, "note", "marks", "reference", "sample", "palette", "target"].includes(k),
    )
  )
    throw Error();
  const row = entries.parse([
    {
      tool,
      name,
      day,
      values,
      is_deleted: false,
      id: crypto.randomUUID(),
      updated_at: new Date().toISOString(),
    },
  ])[0]!;
  if (result(spec, row.values) === null || !Number.isFinite(Date.parse(row.day))) throw Error();
  return row;
}
export function receipt(lines: string[]) {
  return lines
    .join("\n")
    .replaceAll("ı", "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("₺", "TRY")
    .replace(/[^\n -~]/g, " ")
    .slice(0, 4096);
}
