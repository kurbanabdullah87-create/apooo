import type { Page } from "@playwright/test";
import { loadEnv } from "vite";

const id = "11111111-1111-4111-8111-111111111111";
export async function mockLocalSession(page: Page) {
  const url = loadEnv("development", process.cwd(), "VITE_SUPABASE_URL").VITE_SUPABASE_URL;
  if (!url) throw new Error("VITE_SUPABASE_URL gerekli.");
  const origin = new URL(url).origin;
  const storageKey = "sb-" + new URL(url).hostname.split(".")[0] + "-auth-token";
  const user = { id, email: "playwright@example.invalid", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const jwt = [Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url"), Buffer.from(JSON.stringify({ sub: id, exp, aud: "authenticated", role: "authenticated" })).toString("base64url"), "test"].join(".");
  await page.addInitScript(({ storageKey, user, jwt, exp }) => {
    localStorage.setItem(storageKey, JSON.stringify({ access_token: jwt, refresh_token: "test", token_type: "bearer", expires_at: exp, expires_in: 3600, user }));
    localStorage.setItem("saha-guide-seen", "1");
    localStorage.setItem(`saha-workspace-tour-v1:${user.id}`, "done");
  }, { storageKey, user, jwt, exp });
  await page.route("**/*", async (route) => {
    const request = route.request();
    const target = new URL(request.url());
    if (target.origin !== origin) {
      if (target.hostname === "127.0.0.1" || target.hostname === "localhost") {
        if (request.method() === "GET" || request.method() === "HEAD") return route.continue();
      }
      return route.abort();
    }
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (target.pathname === "/auth/v1/user") return route.fulfill({ json: user, headers });
    if (target.pathname.startsWith("/auth/")) return route.fulfill({ status: 400, json: { message: "Mock auth only" }, headers });
    if (target.pathname.startsWith("/rest/v1/rpc/")) {
      const name = target.pathname.split("/").pop();
      return route.fulfill({ json: name === "is_app_admin" ? false : {}, headers });
    }
    if (target.pathname.startsWith("/rest/v1/")) {
      if (request.method() !== "GET") return route.fulfill({ status: 403, json: { message: "Writes disabled in test" }, headers });
      const table = target.pathname.split("/").pop();
      const profile = { id, team_id: id, username: "Test", display_name: "Test", is_pro: false };
      const business = { id, team_id: id, name: "Test", currency: "TRY", is_default: true, is_archived: false };
      const rows = table === "profiles" ? [profile] : table === "business_profiles" ? [business]
        : table === "user_roles" && !target.searchParams.has("role") ? [{ role: "usta" }] : [];
      const single = request.headers()["accept"]?.includes("vnd.pgrst.object");
      return route.fulfill({ json: single ? rows[0] ?? null : rows, headers });
    }
    return route.abort();
  });
}
