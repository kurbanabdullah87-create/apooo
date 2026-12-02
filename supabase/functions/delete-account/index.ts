import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://localhost", "http://localhost", "capacitor://localhost", "https://sahav2full.vercel.app"]);
function reply(request: Request, body: Record<string, unknown>, status = 200) {
  const origin = request.headers.get("origin") ?? "";
  const allowed = allowedOrigins.has(origin);
  return new Response(JSON.stringify(body), { status: allowed ? status : 403, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": allowed ? origin : "null", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" } });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return reply(request, { ok: true });
  if (request.method !== "POST") return reply(request, { error: "method_not_allowed" }, 405);
  const authorization = request.headers.get("Authorization") ?? "";
  const jwt = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!jwt) return reply(request, { error: "unauthorized" }, 401);
  if (!url || !anonKey || !serviceRoleKey) return reply(request, { error: "server_not_configured" }, 500);

  const userClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${jwt}` } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser(jwt);
  if (authError || !user) return reply(request, { error: "unauthorized" }, 401);
  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("Account deletion failed", error.name);
    return reply(request, { error: "account_deletion_failed" }, 500);
  }
  return reply(request, { deleted: true });
});
