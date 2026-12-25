import { test, expect, chromium, webkit, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { mockLocalSession } from "./local-session";

const routes = [
  "/panel", "/isler", "/gunluk", "/yevmiye", "/puantaj", "/randevu",
  "/cari", "/cari/yeni", "/cari/22222222-2222-4222-8222-222222222222",
  "/teklif", "/banka", "/borc", "/giderler", "/rapor", "/saglik", "/doviz",
  "/stok", "/alim", "/metraj", "/sozlesme", "/garanti", "/ayarlar",
  "/yapay-zeka", "/ekipman", "/hesaplayici", "/atolye?modul=0",
  "/tekrarlayan", "/karlilik", "/zarflar", "/hava",
];

for (const browserName of ["chromium", "webkit"] as const) {
  for (const [width, height] of [[320, 700], [390, 844], [430, 932], [844, 390]] as const) {
    test.describe(`${browserName} ${width}x${height}`, () => {
      let browser: Browser, context: BrowserContext, page: Page;
      test.beforeAll(async () => { browser = await (browserName === "chromium" ? chromium : webkit).launch(); });
      test.beforeEach(async ({ baseURL }) => {
        context = await browser.newContext({ baseURL, viewport: { width, height }, hasTouch: true, isMobile: true });
        page = await context.newPage();
        await mockLocalSession(page);
      });
      test.afterEach(async () => { await context.close(); });
      test.afterAll(async () => { await browser.close(); });
      test("table cells receive mobile card labels", async () => {
        await page.goto("/panel");
        await expect(page.locator("main.app-workspace")).toBeVisible();
        await page.evaluate(() => {
          const table = document.createElement("table");
          table.innerHTML = "<thead><tr><th>İş</th><th>Tutar</th></tr></thead><tbody><tr><td>Örnek</td><td>125</td></tr></tbody>";
          document.querySelector("main.app-workspace")!.append(table);
        });
        const table = page.locator('table[data-mobile-cards="true"]').last();
        await expect(table.locator("td").first()).toHaveAttribute("data-mobile-label", "İş");
        await expect(table.locator("tbody tr")).toHaveCSS("display", "block");
      });
      test("screens fit the viewport", async () => {
        test.setTimeout(180_000);
        for (const route of routes) {
          await page.goto(route);
          await expect(page.locator("main.app-workspace")).toBeVisible();
          await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: route }).toBeLessThanOrEqual(width);
        }
      });
      test("quick form remains usable at keyboard height", async () => {
        await page.goto("/panel");
        await page.locator(".shell-mobile-quick-add").click();
        await page.getByRole("button", { name: "Tahsilat / Gelir" }).click();
        const dialog = page.getByRole("dialog", { name: "Tahsilat ekle" });
        await expect(dialog).toBeVisible();
        await page.setViewportSize({ width, height: Math.min(height, 420) });
        const amount = dialog.locator('input[inputmode="decimal"]').first();
        await amount.fill("1250");
        const save = dialog.getByRole("button", { name: "Kaydet" });
        await save.scrollIntoViewIfNeeded();
        await expect(save).toBeInViewport();
        expect(await save.evaluate(el => {
          const r = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        })).toBe(true);
      });
    });
  }
}
