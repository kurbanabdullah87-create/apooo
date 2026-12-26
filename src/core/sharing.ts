import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
export const backend = supabase as unknown as SupabaseClient;
export const tokenSchema = z.string().regex(/^[0-9a-f]{64}$/);
const idSchema = z.string().uuid();
export async function publicShare(action: string, token: string, fields: Record<string, unknown> = {}) {
  const { data, error } = await backend.functions.invoke("public-share", {
    body: { action, token: tokenSchema.parse(token), ...fields },
  });
  if (error) throw error;
  return data.result as unknown;
}
export const cardSchema = z.object({
  kind: z.enum(["job", "survey"]),
  title: z.string().max(160),
  state: z.string().nullable(),
  balance: z.number().nullable(),
  image: z.string().startsWith("data:image/jpeg;base64,").nullable(),
  expires: z.string(),
  answered: z.boolean(),
});
export const listSchema = z.array(
  z.object({
    id: idSchema,
    token: idSchema,
    share_secret: tokenSchema,
    title: z.string(),
    rating: z.number().nullable(),
    feedback: z.string().nullable(),
    expires_at: z.string(),
    revoked: z.boolean(),
  }),
);
export function linkTo(token: string) {
  const origin =
    import.meta.env["VITE_PUBLIC_APP_URL"] ||
    (window.location.hostname === "localhost"
      ? "https://sahav2full.vercel.app"
      : window.location.origin);
  return new URL("/paylasim#" + tokenSchema.parse(token), origin).href;
}
