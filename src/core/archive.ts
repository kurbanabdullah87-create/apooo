import { z } from "zod";
import { tools } from "./tools";
const schema = z.object({
  id: z.string().uuid(),
  tool: z
    .number()
    .int()
    .refine((id) => tools.some((tool) => tool.id === id && id !== 12 && id !== 38)),
  name: z.string().min(1).max(200),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  values: z.record(z.string(), z.string().max(5000)),
  updated_at: z
    .string()
    .datetime()
    .refine((t) => Date.parse(t) < Date.now() + 86400000),
  is_deleted: z.boolean(),
  after: z.string().startsWith("data:image/jpeg;base64,").optional(),
  image: z.string().startsWith("data:image/jpeg;base64,").optional(),
  ink: z.string().startsWith("data:image/png;base64,").optional(),
});
export type Entry = z.infer<typeof schema>;
export const entries = z.array(schema).max(10000);
export function merge(a: Entry[], b: Entry[]) {
  const rows = new Map(a.map((e) => [e.id, e]));
  for (const row of b) {
    const old = rows.get(row.id);
    if (!old || old.updated_at < row.updated_at) rows.set(row.id, row);
  }
  return [...rows.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}
const header = new TextEncoder().encode("YVM1");
async function derive(pass: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, hash: "SHA-256", iterations: 600000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function encode(rows: Entry[], pass: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: header },
    await derive(pass, salt),
    new TextEncoder().encode(JSON.stringify(entries.parse(rows))),
  );
  return new Blob([header, salt, iv, body], { type: "application/octet-stream" });
}
export async function decode(data: ArrayBuffer, pass: string) {
  if (
    data.byteLength > 64 * 1024 * 1024 ||
    data.byteLength < 48 ||
    new TextDecoder().decode(data.slice(0, 4)) !== "YVM1"
  )
    throw Error("YVM");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: data.slice(20, 32), additionalData: header },
    await derive(pass, new Uint8Array(data.slice(4, 20))),
    data.slice(32),
  );
  return entries.parse(JSON.parse(new TextDecoder().decode(plain)));
}
