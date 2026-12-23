import { z } from "zod";
export type Point = { x: number; y: number };
export type Mark = { a: Point; b: Point; mode: string; text: string };
export const lengthOf = ({ a, b }: Mark) => Math.hypot(b.x - a.x, b.y - a.y);
export function measure(marks: Mark[], cm: number) {
  if (marks.length < 2 || !Number.isFinite(cm) || cm <= 0) return null;
  const reference = lengthOf(marks[0]!);
  return reference >= 10
    ? Math.round((100 * cm * lengthOf(marks.at(-1)!)) / reference) / 100
    : null;
}
export function swatches(input: string) {
  return input
    .split("\n")
    .slice(0, 500)
    .flatMap((line) => {
      const match = line.trim().match(/^(.{1,60}?)\s+#([0-9a-f]{6})$/i);
      return match
        ? [{ name: match[1]!, rgb: match[2]!.match(/../g)!.map((s) => parseInt(s, 16)) }]
        : [];
    });
}
export function closest(rgb: number[], palette: string) {
  return swatches(palette)
    .map((p) => ({ ...p, d: p.rgb.reduce((sum, v, i) => sum + (rgb[i]! - v) ** 2, 0) }))
    .sort((a, b) => a.d - b.d)[0]?.name;
}
const point = z.object({
  x: z.number().finite().min(0).max(4096),
  y: z.number().finite().min(0).max(4096),
});
const shape = z
  .array(
    z.object({
      a: point,
      b: point,
      mode: z.enum(["line", "window", "arrow", "room", "door"]),
      text: z.string().max(35),
    }),
  )
  .max(24);
export function parseMarks(raw: string) {
  try {
    return shape.parse(JSON.parse(raw));
  } catch {
    return [];
  }
}
