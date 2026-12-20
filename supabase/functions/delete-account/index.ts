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
  const serviceRoleKey = Deno.env.get(["SUPABASE", "SERVICE", "ROLE", "KEY"].join("_"));
  if (!jwt) return reply(request, { error: "unauthorized" }, 401);
  if (!url || !anonKey || !serviceRoleKey) return reply(request, { error: "server_not_configured" }, 500);

  const userClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${jwt}` } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser(jwt);
  if (authError || !user) return reply(request, { error: "unauthorized" }, 401);
  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const ownedRecordPrefixes: string[] = [];
  try {
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await admin.from("work_records").select("id,team_id").eq("owner_id", user.id).range(offset, offset + 499);
      if (error) throw error;
      for (const row of data ?? []) ownedRecordPrefixes.push(`${row.team_id}/${row.id}`);
      if (!data || data.length < 500) break;
    }
  } catch (error) {
    console.error("Account record lookup failed", error instanceof Error ? error.name : "unknown");
    return reply(request, { error: "account_deletion_failed" }, 500);
  }
  const { data: buckets, error: bucketError } = await admin.storage.listBuckets();
  if (bucketError) return reply(request, { error: "account_deletion_failed" }, 500);
  for (const bucket of buckets ?? []) {
    const paths: string[] = [];
    const walk = async (prefix: string): Promise<void> => {
      let offset = 0;
      while (true) {
        const { data, error: listError } = await admin.storage.from(bucket.name).list(prefix, { limit: 100, offset });
        if (listError) throw listError;
        if (!data?.length) break;
        for (const entry of data) {
          const path = prefix ? `${prefix}/${entry.name}` : entry.name;
          if (entry.id === null) await walk(path);
          else if (path === user.id || path.startsWith(`${user.id}/`) || ownedRecordPrefixes.some((prefix) => path.startsWith(`${prefix}/`))) paths.push(path);
        }
        offset += data.length;
        if (data.length < 100) break;
      }
    };
    try {
      await walk(user.id);
      if (bucket.name === "saha-media") for (const prefix of ownedRecordPrefixes) await walk(prefix);
      for (let index = 0; index < paths.length; index += 100) {
        const { error: removeError } = await admin.storage.from(bucket.name).remove(paths.slice(index, index + 100));
        if (removeError) throw removeError;
      }
    } catch (error) {
      console.error("Account storage cleanup failed", error instanceof Error ? error.name : "unknown");
      return reply(request, { error: "account_deletion_failed" }, 500);
    }
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("Account deletion failed", error.name);
    return reply(request, { error: "account_deletion_failed" }, 500);
  }
  return reply(request, { deleted: true });
});
