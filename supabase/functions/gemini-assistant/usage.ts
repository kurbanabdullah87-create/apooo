import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
type Usage = { promptTokenCount?: unknown; candidatesTokenCount?: unknown };
export async function beginUsage(admin: SupabaseClient, userId: string, keyId: string, model: string): Promise<string> {
  const { data, error } = await admin.from("external_ai_usage").insert({ user_id: userId, key_id: keyId, model }).select("id").single();
  if (error || !data?.id) throw new Error("usage_unavailable");
  await admin.from("external_ai_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyId).eq("user_id", userId);
  return data.id as string;
}
function count(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 100_000_000 ? value : null;
}
function rate(name: string): number | null {
  const raw = Deno.env.get(name);
  if (!raw || !/^\d+(\.\d+)?$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value <= 1000 ? value : null;
}
export async function finishUsage(admin: SupabaseClient, userId: string, id: string, status: "succeeded" | "failed", usage?: Usage): Promise<boolean> {
  const input = count(usage?.promptTokenCount), output = count(usage?.candidatesTokenCount);
  const inRate = rate("GEMINI_INPUT_USD_PER_MILLION"), outRate = rate("GEMINI_OUTPUT_USD_PER_MILLION");
  const cost = input !== null && output !== null && inRate !== null && outRate !== null ? (input * inRate + output * outRate) / 1_000_000 : null;
  const { data, error } = await admin.from("external_ai_usage").update({ status, input_tokens: input, output_tokens: output, estimated_cost_usd: cost, completed_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId).select("id").maybeSingle();
  return !error && !!data;
}
