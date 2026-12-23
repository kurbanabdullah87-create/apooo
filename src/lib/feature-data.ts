import { z } from "zod";
export function parseFeatureData<T>(value: unknown, schema: z.ZodType<T>, fallback: T): T {
  try {
    const result = schema.safeParse(JSON.parse(String(value ?? "")));
    return result.success ? result.data : fallback;
  } catch { return fallback; }
}
