import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";

const base = process.env.SUPABASE_URL;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anon = process.env.SUPABASE_ANON_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY;
if (!process.argv.includes("--run") || base !== "https://diaefnkygcbpbzrtmank.supabase.co" || !service || !anon) {
  throw new Error("Canlı güvenlik testi için açık çalıştırma seçeneği ve sunucu ortamı gerekli.");
}
async function request(path, { method = "GET", token = anon, apiKey = anon, body, raw = false } = {}) {
  const response = await fetch(base + path, {
    method, headers: { apikey: apiKey, Authorization: `Bearer ${token}`,
      ...(path.startsWith("/functions/v1/") ? { Origin: "https://sahav2full.vercel.app" } : {}),
      "Content-Type": raw ? "text/plain" : "application/json", Prefer: "return=representation" },
    ...(body === undefined ? {} : { body: raw ? body : JSON.stringify(body) }),
    signal: AbortSignal.timeout(30000),
  });
  let data = null;
  try { data = await response.json(); } catch { /* empty response */ }
  return { status: response.status, ok: response.ok, data };
}
const privileged = (path, options = {}) => request(path, { ...options, token: service, apiKey: service });
const users = [];
async function createTestUser() {
  const email = `security-check-${randomUUID()}@example.com`;
  const created = await privileged("/auth/v1/admin/users", { method: "POST",
    body: { email, password: randomBytes(32).toString("base64url"), email_confirm: true } });
  const id = created.data?.user?.id ?? created.data?.id;
  assert.ok(created.ok && id, `Test kullanıcı oluşturma HTTP ${created.status}`);
  const user = { id, email };
  users.push(user);
  const link = await privileged("/auth/v1/admin/generate_link", { method: "POST", body: { type: "magiclink", email } });
  const hash = link.data?.hashed_token ?? link.data?.properties?.hashed_token;
  assert.ok(link.ok && hash, `Test giriş bağlantısı HTTP ${link.status}`);
  const verified = await request("/auth/v1/verify", { method: "POST", body: { type: "magiclink", token_hash: hash } });
  assert.ok(verified.ok && verified.data?.access_token, `Test oturumu HTTP ${verified.status}`);
  user.token = verified.data.access_token;
  return user;
}
try {
  const a = await createTestUser();
  const b = await createTestUser();
  const as = (user, path, options = {}) => request(path, { ...options, token: user.token });
  const record = await as(b, "/rest/v1/work_records", { method: "POST",
    body: { owner_id: b.id, kind: "job", payload: { security_test: true } } });
  const id = record.data?.[0]?.id;
  assert.ok(record.ok && id, `Test kayıt HTTP ${record.status}`);
  for (const method of ["GET", "PATCH", "DELETE"]) {
    const result = await as(a, `/rest/v1/work_records?id=eq.${id}`,
      { method, ...(method === "PATCH" ? { body: { payload: { security_test: true } } } : {}) });
    assert.ok(!result.ok || Array.isArray(result.data) && result.data.length === 0, `İzolasyon ${method}`);
  }
  const promotion = await as(a, `/rest/v1/platform_user_roles?user_id=eq.${a.id}`, { method: "PATCH", body: { role: "admin" } });
  assert.ok(!promotion.ok || Array.isArray(promotion.data) && promotion.data.length === 0, "Rol yükseltme");
  const admin = await as(a, "/rest/v1/rpc/admin_list_authorized_emails", { method: "POST", body: {} });
  assert.equal(admin.status, 403, "Admin RPC");
  const report = await as(b, "/rest/v1/ai_reports", { method: "POST", body: {
    user_id: b.id, scope: "work", reason: "Yanlış bilgi", note: "", answer_excerpt: "test" } });
  assert.ok(report.ok, `AI bildirim HTTP ${report.status}`);
  const reportId = report.data?.[0]?.id;
  assert.ok(reportId, "AI bildirimi doğrulanamadı.");
  const reportRead = await as(a, `/rest/v1/ai_reports?id=eq.${reportId}`);
  assert.ok(!reportRead.ok || Array.isArray(reportRead.data) && reportRead.data.length === 0, "AI bildirim izolasyonu");
  const path = `${b.id}/${id}/security-test.txt`;
  const upload = await as(b, `/storage/v1/object/saha-media/${path}`, { method: "POST", body: "security test", raw: true });
  assert.ok(upload.ok, `Test dosyası HTTP ${upload.status}: ${String(upload.data?.error ?? "")} ${String(upload.data?.message ?? "").slice(0, 120)}`);
  const foreign = await as(a, `/storage/v1/object/authenticated/saha-media/${path}`);
  assert.ok(!foreign.ok, "Depolama izolasyonu");
  const deletion = await as(b, "/functions/v1/delete-account", { method: "POST", body: {} });
  assert.ok(deletion.ok && deletion.data?.deleted, `Hesap silme HTTP ${deletion.status}`);
  b.deleted = true;
  const userGone = await privileged(`/auth/v1/admin/users/${b.id}`);
  const rowsGone = await privileged(`/rest/v1/work_records?owner_id=eq.${b.id}`);
  const reportsGone = await privileged(`/rest/v1/ai_reports?user_id=eq.${b.id}`);
  const filesGone = await privileged("/storage/v1/object/list/saha-media", { method: "POST", body: { prefix: b.id, limit: 100 } });
  assert.ok(userGone.status === 404 && rowsGone.ok && rowsGone.data?.length === 0 &&
    reportsGone.ok && reportsGone.data?.length === 0 && filesGone.ok && filesGone.data?.length === 0,
    "Silme sonrası kayıt veya dosya kaldı.");
  console.log("PASS canlı Auth/RLS, admin 403, AI bildirimi, depolama ve hesap silme.");
} finally {
  for (const user of users.reverse()) {
    if (user.deleted) continue;
    let deleted = false;
    if (user.token) {
      try {
        const response = await request("/functions/v1/delete-account", { method: "POST", token: user.token, body: {} });
        deleted = response.ok && response.data?.deleted;
      } catch { /* fall back to scoped admin cleanup */ }
    }
    if (!deleted) {
      try {
        const list = await privileged("/storage/v1/object/list/saha-media", { method: "POST", body: { prefix: user.id, limit: 100 } });
        if (list.ok && Array.isArray(list.data)) {
          for (const entry of list.data) {
            const nested = await privileged("/storage/v1/object/list/saha-media", { method: "POST", body: { prefix: `${user.id}/${entry.name}`, limit: 100 } });
            if (nested.ok && nested.data?.length) await privileged("/storage/v1/object/saha-media", {
              method: "DELETE", body: { prefixes: nested.data.map(x => `${user.id}/${entry.name}/${x.name}`) } });
          }
        }
        const prep = await privileged("/rest/v1/rpc/prepare_account_deletion", {
          method: "POST", body: { _user_id: user.id, _dry_run: false } });
        assert.ok(prep.ok && prep.data === "ready");
        const removed = await privileged(`/auth/v1/admin/users/${user.id}`, { method: "DELETE" });
        assert.ok(removed.ok);
      } catch {
        console.error("Test hesabı temizlenemedi: " + user.id);
        process.exitCode = 1;
      }
    }
  }
}
