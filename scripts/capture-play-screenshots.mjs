import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const base = new URL(process.env.PLAY_ASSET_URL || "http://127.0.0.1:4179");
if (!["127.0.0.1", "localhost"].includes(base.hostname)) throw new Error("Only a local demo server is allowed.");
const out = new URL("../artifacts/play-store/", import.meta.url);
await mkdir(out, { recursive: true });
const id = "11111111-1111-4111-8111-111111111111";
const profileId = "33333333-3333-4333-8333-333333333333";
const customerId = "22222222-2222-4222-8222-222222222222";
const now = new Date().toISOString();
const date = now.slice(0, 10);
const user = { id, email: "demo@example.invalid", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: now };
const exp = Math.floor(Date.now() / 1000) + 3600;
const jwt = [Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url"), Buffer.from(JSON.stringify({ sub: id, exp, aud: "authenticated", role: "authenticated" })).toString("base64url"), "test"].join(".");
const customer = { id: customerId, owner_id: id, name: "Mavi Yapı", email: null, phone: null, address: "Örnek Mahallesi", rating: 5, notes: null, credit_limit: 0, payment_due_days: 15, is_blocked: false, latitude: null, longitude: null, created_at: now };
const profile = { id: profileId, team_id: id, name: "Saha Atölyesi", description: null, logo_url: null, phone: null, currency: "TRY", default_hourly_rate: 500, color: "#17b8a0", is_default: true, is_archived: false };
const jobs = ["Ofis elektrik tesisatı", "Daire boya uygulaması", "Mutfak montajı"].map((title, index) => ({
  id: `44444444-4444-4444-8444-44444444444${index}`, owner_id: id, team_id: id, profile_id: profileId, kind: "job", created_at: now,
  payload: { title, date, status: index === 0 ? "Devam Ediyor" : "Bekliyor", customer_id: customerId, address: "Örnek Mahallesi", price: 12000 + index * 2500, seconds: 0, vat_rate: 0 },
}));
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: "tr-TR" });
  await context.addInitScript(({ user, jwt, exp }) => {
    localStorage.setItem("sb-saha-e2e-auth-token", JSON.stringify({ access_token: jwt, refresh_token: "test", token_type: "bearer", expires_at: exp, expires_in: 3600, user }));
    localStorage.setItem("saha-guide-seen", "1");
  }, { user, jwt, exp });
  await context.route("**/*", async (route) => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === base.origin) return route.continue();
    if (url.hostname !== "saha-e2e.invalid") return route.abort();
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,apikey,x-client-info,content-type,accept,accept-profile,content-profile,prefer,range", "access-control-allow-methods": "GET,POST,OPTIONS" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (url.pathname === "/auth/v1/user") return route.fulfill({ json: user, headers });
    if (url.pathname.startsWith("/rest/v1/rpc/")) return route.fulfill({ json: url.pathname.endsWith("get_current_access") ? [{ is_admin: false, is_premium: false }] : {}, headers });
    if (url.pathname.startsWith("/rest/v1/")) {
      const table = url.pathname.split("/").pop();
      let rows = table === "profiles" ? [{ id, team_id: id, username: "Demo", display_name: "Saha Ekibi" }] :
        table === "business_profiles" ? [profile] : table === "customers" ? [customer] :
        table === "work_records" && url.searchParams.get("kind") === "eq.job" ? jobs : [];
      const single = request.headers()["accept"]?.includes("vnd.pgrst.object");
      return route.fulfill({ json: single ? rows[0] ?? null : rows, headers });
    }
    return route.abort();
  });
  const page = await context.newPage();
  for (const [name, path] of [["panel", "/panel"], ["isler", "/isler"], ["cari", "/cari"], ["rapor", "/rapor"]]) {
    await page.goto(new URL(path, base).href);
    await page.locator("main.app-workspace").waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    const focus = name === "isler" ? "Ofis elektrik tesisatı" : name === "cari" ? "Mavi Yapı" : null;
    if (focus) {
      const item = page.getByText(focus).first();
      if (await item.count()) {
        await item.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
        await page.waitForTimeout(400);
      } else console.warn(`Demo kaydı görünmedi: ${name}`);
    }
    await page.screenshot({ path: fileURLToPath(new URL(`screen-${name}.png`, out)), animations: "disabled" });
  }
} finally { await browser.close(); }
