
import { createClient } from "npm:@supabase/supabase-js@2";
export async function authenticate(mode: "session" | "api", token: string, url: string, anonKey: string, serviceKey: string) {
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  if (mode === "session") {
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: { user }, error } = await client.auth.getUser(token);
    if (error || !user) return null;
    return { user: { id: user.id }, client, admin, keyId: null as string | null };
  }
  if (!/^wka_[0-9a-f]{64}$/.test(token)) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  const { data: key, error } = await admin.from("external_ai_keys").select("id,user_id").eq("key_hash", hash).is("revoked_at", null).maybeSingle();
  if (error || !key) return null;
  const { data, error: userError } = await admin.auth.admin.getUserById(key.user_id);
  if (userError || !data.user || (data.user.banned_until && Date.parse(data.user.banned_until) > Date.now())) return null;
  return { user: { id: key.user_id }, client: admin, admin, keyId: key.id as string };
}
