import { createClient } from "npm:@supabase/supabase-js@2";
import { edgeJson, edgePreflight, isAllowedOrigin, isBodyTooLarge } from "../_shared/security.ts";

function reply(request: Request, body: Record<string, unknown>, status = 200) {
  return edgeJson(request, body, status);
}

Deno.serve(async (request) => {
  if (!isAllowedOrigin(request)) return reply(request, { error: "origin_not_allowed" }, 403);
  if (request.method === "OPTIONS") return edgePreflight(request);
  if (request.method !== "POST") return reply(request, { error: "method_not_allowed" }, 405);
  if (isBodyTooLarge(request)) return reply(request, { error: "request_too_large" }, 413);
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
