import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@4";

const allowedOrigins = new Set(["https://localhost", "http://localhost", "capacitor://localhost", "https://sahav2full.vercel.app"]);
const TR_MAP: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
const schema = z.object({ username: z.string().trim().min(3).max(64), password: z.string().min(12).max(128), name: z.string().trim().min(2).max(100) }).strict();
function normalizeUsername(value: string) { return value.trim().toLocaleLowerCase("tr-TR").replace(/[çğıöşü]/g, (letter) => TR_MAP[letter] ?? letter); }
function reply(request: Request, body: Record<string, unknown>, status = 200) {
  const origin = request.headers.get("origin") ?? "";
  const allowed = allowedOrigins.has(origin);
  return new Response(JSON.stringify(body), { status: allowed ? status : 403, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": allowed ? origin : "null", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" } });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return reply(request, { ok: true });
  if (request.method !== "POST") return reply(request, { error: "method_not_allowed" }, 405);
  const jwt = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!jwt) return reply(request, { error: "unauthorized" }, 401);
  if (!url || !anonKey || !serviceRoleKey) return reply(request, { error: "server_not_configured" }, 500);

  let raw: unknown;
  try { raw = await request.json(); } catch { return reply(request, { error: "invalid_json" }, 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return reply(request, { error: "invalid_input" }, 400);
  const username = normalizeUsername(parsed.data.username);
  if (!/^[a-z0-9._-]{3,24}$/.test(username)) return reply(request, { error: "invalid_username" }, 400);

  const userClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${jwt}` } } });
  const { data: { user: actor }, error: authError } = await userClient.auth.getUser(jwt);
  if (authError || !actor) return reply(request, { error: "unauthorized" }, 401);
  const { data: isUsta, error: roleError } = await userClient.rpc("is_team_usta");
  if (roleError || isUsta !== true) return reply(request, { error: "usta_required" }, 403);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("team_id").eq("id", actor.id).maybeSingle();
  if (profileError || !profile?.team_id) return reply(request, { error: "team_not_found" }, 400);

  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: created, error: createError } = await admin.auth.admin.createUser({ email: `${username}@saha.local`, password: parsed.data.password, email_confirm: true, user_metadata: { username, display_name: parsed.data.name } });
  if (createError || !created.user) return reply(request, { error: "account_creation_failed" }, 400);
  try {
    const { data: updatedProfile, error: updateProfileError } = await admin.from("profiles").update({ team_id: profile.team_id }).eq("id", created.user.id).select("id").maybeSingle();
    if (updateProfileError || !updatedProfile) throw new Error("profile_update_failed");
    const { error: roleAssignError } = await admin.from("user_roles").upsert({ user_id: created.user.id, role: "cirak" }, { onConflict: "user_id,role" });
    if (roleAssignError) throw new Error("role_assign_failed");
    return reply(request, { id: created.user.id });
  } catch {
    await admin.auth.admin.deleteUser(created.user.id);
    return reply(request, { error: "team_assignment_failed" }, 500);
  }
});
