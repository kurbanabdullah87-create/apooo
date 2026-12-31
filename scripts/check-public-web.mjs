import { chromium, webkit } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const base = new URL(process.env.PUBLIC_CHECK_URL || "https://workorapp.com");
if (!["https:", "http:"].includes(base.protocol)) throw new Error("Geçersiz adres.");
const output = "artifacts/public-security-check";
await mkdir(output, { recursive: true });
let failed = 0;
for (const [name, engine] of [["chromium", chromium], ["webkit", webkit]]) {
  let browser;
  try {
    browser = await engine.launch();
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "tr-TR" });
    await context.addInitScript(() => {
      window.__permissionCalls = 0;
      if (navigator.geolocation) navigator.geolocation.getCurrentPosition = () => { window.__permissionCalls++; };
      if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { window.__permissionCalls++; throw new Error("Denied"); };
    });
    for (const path of ["/", "/auth", "/gizlilik", "/hesap-sil", "/kullanim-sartlari"]) {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      try {
        const response = await page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.locator("h1").first().waitFor({ state: "visible", timeout: 15000 });
        await page.waitForTimeout(500);
        const calls = await page.evaluate(() => window.__permissionCalls);
        if (!response?.ok() || errors.length || calls) throw new Error(`HTTP ${response?.status()}, errors ${errors.length}, permissions ${calls}`);
        await page.screenshot({ path: `${output}/${name}-${path === "/" ? "home" : path.slice(1)}.png` });
        console.log(name, path, "PASS");
      } catch (error) {
        failed++;
        console.log(name, path, "FAIL", String(error).split("\n")[0].slice(0, 180));
      } finally { await page.close(); }
    }
    await context.close();
  } catch (error) { failed++; console.log(name, "FAIL", String(error).split("\n")[0].slice(0, 180)); }
  finally { await browser?.close(); }
}
if (failed) process.exitCode = 1;

