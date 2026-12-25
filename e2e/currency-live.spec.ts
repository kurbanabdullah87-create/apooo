import { test, expect } from "@playwright/test";
import { mockLocalSession } from "./local-session";

test.use({ browserName: "webkit", serviceWorkers: "block" });
test("production currency rate is returned and refreshed", async ({ page }) => {
  test.skip(process.env.LIVE_CURRENCY_CHECK !== "1", "Live check is opt in.");
  await mockLocalSession(page);
  await page.route("https://sahav2full.vercel.app/**", route => route.continue());
  let requests = 0;
  await page.route("https://api.frankfurter.dev/**", route => {
    if (new URL(route.request().url()).searchParams.has("quotes")) requests++;
    return route.continue();
  });
  await page.goto("https://sahav2full.vercel.app/doviz");
  const converter = page.getByRole("region", { name: "Döviz kurları" });
  await expect(converter).toContainText("Günlük referans", { timeout: 30000 });
  await expect(converter).toContainText("₺");
  const before = requests;
  await converter.getByRole("button", { name: "Kuru yenile" }).click();
  await expect.poll(() => requests).toBeGreaterThan(before);
  await expect(converter).toContainText("Günlük referans");
});
