import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { transpile } from "typescript";

function fixture({ admin = false, consent = true } = {}) {
  let handler;
  const calls = [];
  const source = readFileSync(new URL("../supabase/functions/gemini-assistant/index.ts", import.meta.url), "utf8").replace(/^import .*;\r?$/gm, "");
  const deno = { serve: (fn) => { handler = fn; }, env: { get: (name) => ({ SUPABASE_URL: "https://example.test", SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service" })[name] } };
  const client = () => ({
    auth: { getUser: async () => ({ data: { user: { id: "test-user" } }, error: null }) },
    rpc: async (name, args) => {
      calls.push({ name, args });
      const values = { is_admin: admin, legal_consent_status: { gemini: consent }, gemini_vault_key: "test-key-for-provider", consume_api_rate_limit: true, ai_usage_increment: true, set_gemini_vault_key: null };
      return { data: values[name], error: null };
    },
  });
  const edgeJson = (_request, body, status) => Response.json(body, { status });
  const run = new Function("Deno", "createClient", "edgeJson", "edgePreflight", "isAllowedOrigin", "isBodyTooLarge", transpile(source));
  run(deno, client, edgeJson, () => new Response(), () => true, () => false);
  return { calls, request: (body) => handler(new Request("https://example.test", { method: "POST", headers: { Authorization: "Bearer test", "Content-Type": "application/json" }, body: JSON.stringify(body) })) };
}

test("normal users cannot configure Gemini", async () => {
  const { request, calls } = fixture();
  const response = await request({ action: "configure", key: "test-key-123456789012345", paidConfirmed: true });
  assert.equal(response.status, 403);
  assert.equal(calls.some((call) => call.name === "set_gemini_vault_key"), false);
});

test("admin configuration requires confirmation and stores the key server-side", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ name: "models/test" });
  try {
    const { request, calls } = fixture({ admin: true });
    const key = "test-key-123456789012345";
    assert.equal((await request({ action: "configure", key })).status, 400);
    const response = await request({ action: "configure", key, paidConfirmed: true });
    assert.deepEqual(await response.json(), { configured: true });
    assert.equal(calls.some((call) => call.name === "set_gemini_vault_key" && call.args.p_key === key), true);
  } finally { globalThis.fetch = originalFetch; }
});

test("Gemini requires consent and rejects sensitive questions", async () => {
  assert.equal((await fixture({ consent: false }).request({ message: "Merhaba" })).status, 403);
  assert.equal((await fixture().request({ message: "Bana user@example.com adresini açıkla" })).status, 400);
});

test("actual question and opted-in history reach the provider", async () => {
  const originalFetch = globalThis.fetch;
  let payload;
  globalThis.fetch = async (_url, options) => {
    payload = JSON.parse(options.body);
    return Response.json({ candidates: [{ content: { parts: [{ text: "Yanıt" }] } }] });
  };
  try {
    const response = await fixture().request({ message: "Giderleri açıkla", scope: "finance", context: { expensesMonth: 50 }, history: [{ role: "user", text: "Özet" }, { role: "assistant", text: "Hazır" }] });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).answer, "Yanıt");
    assert.equal(payload.contents.at(-1).parts.at(-1).text, "Giderleri açıkla");
    assert.equal(payload.contents[1].role, "model");
  } finally { globalThis.fetch = originalFetch; }
});
