
import { edgeJson, edgePreflight, isAllowedOrigin, readBoundedJson } from "../_shared/security.ts";
import { authenticate } from "../gemini-assistant/auth.ts";
Deno.serve(async (request) => {
if (request.method === "OPTIONS") return edgePreflight(request);
if (!isAllowedOrigin(request)) return edgeJson(request, { error: "origin_not_allowed" }, 403);
if (request.method !== "POST") return edgeJson(request, { error: "method_not_allowed" }, 405);
const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
const url = Deno.env.get("SUPABASE_URL") ?? "";
const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const service = Deno.env.get(["SUPABASE", "SERVICE", "ROLE", "KEY"].join("_")) ?? "";
if (!token) return edgeJson(request, { error: "unauthorized" }, 401);
if (!url || !anon || !service) return edgeJson(request, { error: "server_not_configured" }, 503);
try {
const principal = await authenticate("session", token, url, anon, service);
if (!principal) return edgeJson(request, { error: "unauthorized" }, 401);
const { user, admin } = principal;
const secret = await crypto.subtle.importKey("raw", new TextEncoder().encode(service), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
const digest = await crypto.subtle.sign("HMAC", secret, new TextEncoder().encode(`external-ai-keys:${user.id}`));
const bucket = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
const limited = await admin.rpc("consume_api_rate_limit", { _bucket_key: bucket, _max_attempts: 30, _window_seconds: 60 });
if (limited.error) return edgeJson(request, { error: "rate_limit_unavailable" }, 503);
if (limited.data !== true) return edgeJson(request, { error: "rate_limited" }, 429);
const parsed = await readBoundedJson(request, 2048);
if (!parsed.ok) return edgeJson(request, { error: parsed.status === 413 ? "request_too_large" : "invalid_json" }, parsed.status);
const body = parsed.value;
if (!body || typeof body !== "object" || Array.isArray(body)) return edgeJson(request, { error: "invalid_request" }, 400);
const input = body as Record<string, unknown>;
if (input.action === "list") {
const result = await admin.from("external_ai_keys").select("id,label,prefix,created_at,revoked_at,last_used_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);
if (result.error) return edgeJson(request, { error: "keys_unavailable" }, 503);
return edgeJson(request, { keys: result.data });
}
if (input.action === "revoke") {
if (typeof input.id !== "string" || !/^[0-9a-f-]{36}$/i.test(input.id)) return edgeJson(request, { error: "invalid_request" }, 400);
const result = await admin.from("external_ai_keys").update({ revoked_at: new Date().toISOString() }).eq("user_id", user.id).eq("id", input.id).is("revoked_at", null).select("id").maybeSingle();
if (result.error) return edgeJson(request, { error: "keys_unavailable" }, 503);
if (!result.data) return edgeJson(request, { error: "key_not_found" }, 404);
return edgeJson(request, { revoked: true });
}
if (input.action === "create" || input.action === "rotate") {
const label = typeof input.label === "string" ? input.label.trim() : "";
const replace = input.action === "rotate" ? input.id : null;
if (!label || label.length > 80) return edgeJson(request, { error: "invalid_request" }, 400);
if (replace !== null && (typeof replace !== "string" || !/^[0-9a-f-]{36}$/i.test(replace))) return edgeJson(request, { error: "invalid_request" }, 400);
const bytes = crypto.getRandomValues(new Uint8Array(32));
const key = "wka_" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const hashBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
const hash = [...new Uint8Array(hashBytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const result = await admin.rpc("create_external_ai_key", { p_user_id: user.id, p_label: label, p_prefix: key.slice(0, 12), p_key_hash: hash, p_replace: replace });
if (result.error) return edgeJson(request, { error: "key_creation_failed" }, 400);
return edgeJson(request, { id: result.data, key });
}
return edgeJson(request, { error: "invalid_request" }, 400);
} catch {
return edgeJson(request, { error: "service_unavailable" }, 503);
}
});
