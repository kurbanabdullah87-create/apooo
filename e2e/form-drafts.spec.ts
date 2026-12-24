import { expect, test } from "@playwright/test";
import { mockLocalSession } from "./local-session";

test.use({ channel: "chrome", viewport: { width: 360, height: 640 }, serviceWorkers: "block" });
test("teklif taslağı yeniden açılır", async ({ page, baseURL }) => {
  if (!baseURL || !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) throw new Error("Yalnız yerel sunucu kullanılabilir.");
  await mockLocalSession(page);
  await page.goto("/teklif");
  await page.locator("#offer-title").fill("Deneme teklif");
  await page.locator("#offer-customer").fill("Deneme müşteri");
  await expect.poll(async () => page.evaluate(async () => {
    const databases = await indexedDB.databases();
    return databases.some((database) => database.name === "keyval-store");
  })).toBe(true);
  await page.waitForTimeout(700);
  await page.reload();
  await page.getByRole("button", { name: "Taslağı aç" }).click();
  await expect(page.locator("#offer-title")).toHaveValue("Deneme teklif");
  await expect(page.locator("#offer-customer")).toHaveValue("Deneme müşteri");
});

test("müşteri formu taslağı yeniden açılır", async ({ page, baseURL }) => {
  if (!baseURL || !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) throw new Error("Yalnız yerel sunucu kullanılabilir.");
  await mockLocalSession(page);
  await page.goto("/cari/yeni");
  const name = page.locator("form input:visible").first();
  await name.fill("Taslak müşteri");
  await page.waitForTimeout(700);
  await page.reload();
  await page.getByRole("button", { name: "Taslağı aç" }).click();
  await expect(name).toHaveValue("Taslak müşteri");
});
