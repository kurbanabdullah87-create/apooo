import test from "node:test";
import assert from "node:assert/strict";
import worker, { gatewayTarget, handleGateway, handleAsset } from "./worker.mjs";
import { isPrivatePageUrl, renderRobots } from "./seo-paths.mjs";

const origin = "https://diaefnkygcbpbzrtmank.supabase.co";
const base = "https://example.workers.dev";

test("robots allows crawling private shells so noindex can be read", () => {
  const robots = renderRobots("https://workorapp.com");
  assert.match(robots, /Disallow: \/__/);
  assert.doesNotMatch(robots, /Disallow: \/(?:panel|auth|cari)/);
  assert.match(robots, /Sitemap: https:\/\/workorapp\.com\/sitemap\.xml/);
  assert.equal(isPrivatePageUrl(new URL(base + "/cari-takip/")), false);
  assert.equal(isPrivatePageUrl(new URL(base + "/cari/123?tab=1")), true);
});

test("private pages and account deletion flow are noindex and never cached", async () => {
  const assets = { fetch: async () => new Response("<html>Shell</html>", { headers: { "Content-Type": "text/html" } }) };
  for (const path of ["/panel", "/auth?next=panel", "/cari/123", "/hesap-sil?app=1"]) {
    const response = await worker.fetch(new Request(base + path), { ASSETS: assets });
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow", path);
    assert.match(response.headers.get("Cache-Control"), /no-store/, path);
  }
  const home = await worker.fetch(new Request(base + "/"), { ASSETS: assets });
  assert.equal(home.headers.get("X-Robots-Tag"), null);
});

test("www custom domain redirects to the canonical HTTPS host", async () => {
  const response = await worker.fetch(new Request("https://www.workorapp.com/auth?source=www"), {});
  assert.equal(response.status, 301);
  assert.equal(response.headers.get("Location"), "https://workorapp.com/auth?source=www");
});

test("missing bundles never return the SPA document", async () => {
  const assets = { fetch: async () => new Response("<html></html>", { headers: { "Content-Type": "text/html" } }) };
  const missing = await handleAsset(new Request(`${base}/assets/missing.js`), assets);
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get("cache-control"), "no-store");
  const page = await handleAsset(new Request(`${base}/panel`), assets);
  assert.equal(page.headers.get("cache-control"), "no-store");
  const unchanged = await handleAsset(new Request(`${base}/assets/app.js`), {
    fetch: async () => new Response(null, { status: 304 }),
  });
  assert.equal(unchanged.status, 304);
});

  test("homepage serves the app entry with a short cache", async () => {
    const assets = { fetch: async (request) => {
      assert.equal(new URL(request.url).pathname, "/");
      return new Response("<html>App entry</html>", { headers: { "Content-Type": "text/html" } });
    } };
    const response = await worker.fetch(new Request(`${base}/?source=home`), { ASSETS: assets });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "<html>App entry</html>");
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=0, s-maxage=300, stale-while-revalidate=60");
});
test("only fixed Supabase API paths are forwarded", () => {
  assert.equal(gatewayTarget(base + "/__supabase/rest/v1/jobs?select=id", origin).href,
    origin + "/rest/v1/jobs?select=id");
  assert.equal(gatewayTarget(base + "/__supabase/other", origin), null);
  assert.throws(() => gatewayTarget(base + "/__supabase/rest/v1", "https://evil.example"));
});
test("preserves authorization without forwarding cookies or caching", async () => {
  const request = new Request(base + "/__supabase/rest/v1/jobs", {
    headers: { authorization: "Bearer test", apikey: "test", cookie: "private=1", origin: base },
  });
  const result = await handleGateway(request, { SUPABASE_ORIGIN: origin }, async (upstream) => {
    assert.equal(upstream.headers.get("authorization"), "Bearer test");
    assert.equal(upstream.headers.get("cookie"), null);
    assert.equal(upstream.headers.get("origin"), base);
    return new Response("ok", { headers: { "Set-Cookie": "test=1; Path=/", "Clear-Site-Data": '"storage"' } });
  });
  assert.equal(await result.text(), "ok");
  assert.match(result.headers.get("cache-control"), /no-store/);
  assert.equal(result.headers.get("set-cookie"), null);
  assert.equal(result.headers.get("clear-site-data"), null);
});
test("isolates uploaded HTML while preserving its contents", async () => {
  const request = new Request(base + "/__supabase/storage/v1/object/public/files/example.html");
  const body = "<script>alert(1)</script>";
  const result = await handleGateway(request, { SUPABASE_ORIGIN: origin }, async () =>
    new Response(body, { headers: {
      "Content-Type": "text/html", "Access-Control-Allow-Origin": "*",
      "Content-Security-Policy": "script-src 'unsafe-inline'", "Refresh": "0;url=/",
    } }));
  assert.equal(result.headers.get("access-control-allow-origin"), null);
  assert.equal(result.headers.get("refresh"), null);
  assert.equal(result.headers.get("x-content-type-options"), "nosniff");
  assert.equal(result.headers.get("content-security-policy"), "default-src 'none'; frame-ancestors 'none'; sandbox");
  assert.equal(await result.text(), body);
});
test("rejects foreign origins and upstream redirects", async () => {
  const request = new Request(base + "/__supabase/auth/v1/token", {
    headers: { origin: "https://evil.example" },
  });
  assert.equal((await handleGateway(request, { SUPABASE_ORIGIN: origin })).status, 403);
  const redirect = await handleGateway(new Request(base + "/__supabase/auth/v1/token"),
    { SUPABASE_ORIGIN: origin }, async () => Response.redirect("https://evil.example"));
  assert.equal(redirect.status, 502);
});
test("forwards writes without changing the body", async () => {
  const request = new Request(base + "/__supabase/rest/v1/jobs", {
    method: "POST", headers: { "content-type": "application/json", authorization: "Bearer test" },
    body: '{"name":"test"}',
  });
  const result = await handleGateway(request, { SUPABASE_ORIGIN: origin }, async (upstream) => {
    assert.equal(upstream.method, "POST");
    assert.equal(await upstream.text(), '{"name":"test"}');
    return new Response(null, { status: 201 });
  });
  assert.equal(result.status, 201);
});
test("limits authentication attempts before reaching Supabase", async () => {
  const request = new Request(base + "/__supabase/auth/v1/token", { method: "POST" });
  const result = await handleGateway(request, {
    SUPABASE_ORIGIN: origin,
    AUTH_RATE_LIMITER: { limit: async () => ({ success: false }) },
  }, async () => { throw Error("unexpected upstream call"); });
  assert.equal(result.status, 429);
  assert.equal(result.headers.get("retry-after"), "60");
});
