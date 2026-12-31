// Yalnız ayrılmış test hesapları ve test projesi üzerinde çalıştırın.
import assert from "node:assert/strict";

const env = process.env;
const required = ["SECURITY_TEST_URL", "SECURITY_TEST_ANON_KEY", "SECURITY_TEST_PROJECT_REF",
  "SECURITY_TEST_USER_A_EMAIL", "SECURITY_TEST_USER_A_PASSWORD", "SECURITY_TEST_USER_B_EMAIL",
  "SECURITY_TEST_USER_B_PASSWORD", "SECURITY_TEST_ADMIN_EMAIL", "SECURITY_TEST_ADMIN_PASSWORD"];
if (env.SECURITY_TEST_DISPOSABLE !== "yes" || required.some((key) => !env[key])) {
  throw new Error("Ayrılmış test projesi ve üç test hesabı yapılandırılmalı. README güvenlik testi notuna bakın.");
}
const base = new URL(env.SECURITY_TEST_URL);
assert.equal(base.protocol, "https:");
assert.equal(base.hostname, `${env.SECURITY_TEST_PROJECT_REF}.supabase.co`);
const emails = [env.SECURITY_TEST_USER_A_EMAIL, env.SECURITY_TEST_USER_B_EMAIL, env.SECURITY_TEST_ADMIN_EMAIL];
assert.equal(new Set(emails.map((email) => email.toLowerCase())).size, 3);

async function request(path, token, method = "GET", body) {
  const response = await fetch(new URL(path, base), {
    method, headers: { apikey: env.SECURITY_TEST_ANON_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Content-Type": "application/json", Prefer: "return=representation" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15000),
  });
  let data = null;
  try { data = await response.json(); } catch { /* empty response */ }
  return { status: response.status, ok: response.ok, data };
}
async function login(email, password) {
  const result = await request("/auth/v1/token?grant_type=password", null, "POST", { email, password });
  assert.ok(result.ok && result.data?.access_token && result.data?.user?.id, "Test hesabı girişi başarısız.");
  return { token: result.data.access_token, id: result.data.user.id };
}
const [a, b, admin] = await Promise.all([
  login(emails[0], env.SECURITY_TEST_USER_A_PASSWORD),
  login(emails[1], env.SECURITY_TEST_USER_B_PASSWORD),
  login(emails[2], env.SECURITY_TEST_ADMIN_PASSWORD),
]);
assert.equal(new Set([a.id, b.id, admin.id]).size, 3);
for (const user of [a, b]) {
  const role = await request("/rest/v1/rpc/is_admin", user.token, "POST", {});
  assert.ok(role.ok && role.data === false, "Normal test hesabı admin olmamalı.");
}
const own = await request(`/rest/v1/platform_user_roles?user_id=eq.${a.id}&select=user_id,role`, a.token);
assert.ok(own.ok && own.data?.length === 1 && own.data[0].role === "user", "Kendi rolü okunmalı.");
const other = await request(`/rest/v1/platform_user_roles?user_id=eq.${b.id}&select=user_id,role`, a.token);
assert.ok(!other.ok || other.data?.length === 0, "Başka hesabın rolü görünmemeli.");
const promote = await request(`/rest/v1/platform_user_roles?user_id=eq.${a.id}`, a.token, "PATCH", { role: "admin" });
assert.ok(!promote.ok || promote.data?.length === 0, "Normal kullanıcı rolünü değiştirebildi; test hesabını kontrol edin.");
const remove = await request(`/rest/v1/platform_user_roles?user_id=eq.${b.id}`, a.token, "DELETE");
assert.ok(!remove.ok || remove.data?.length === 0, "Başka hesabın rolü silinebildi.");
const privateTable = await request("/rest/v1/authorized_emails?select=email", a.token);
assert.ok(!privateTable.ok || privateTable.data?.length === 0, "Yönetici tablosu açık.");
const denied = await request("/rest/v1/rpc/admin_list_authorized_emails", a.token, "POST", {});
assert.equal(denied.status, 403, "Yönetici RPC normal kullanıcı için 403 dönmeli.");
const allowed = await request("/rest/v1/rpc/admin_list_authorized_emails", admin.token, "POST", {});
assert.ok(allowed.ok && Array.isArray(allowed.data), "Yönetici RPC erişimi başarısız.");
const adminRole = await request("/rest/v1/rpc/is_admin", admin.token, "POST", {});
assert.ok(adminRole.ok && adminRole.data === true, "Yönetici rolü doğrulanamadı.");
console.log("PASS: rol izolasyonu, admin RPC 403 ve yönetici erişimi.");

