import { test, expect } from "@playwright/test";
import { mockLocalSession } from "./local-session";

test("360px navigation and quick add remain accessible", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await mockLocalSession(page);
  await page.goto((process.env.BASE_URL || "http://127.0.0.1:4173") + "/panel");
  const dock = page.locator(".mobile-glass-dock");
  await expect(dock.getByRole("link", { name: "Bugün" })).toBeVisible();
  await expect(dock.getByRole("link", { name: "Müşteriler" })).toBeVisible();
  await dock.getByRole("button", { name: "Hızlı ekle" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Yeni iş" })).toBeVisible();
  await page.keyboard.press("Escape");
  await dock.getByText("Diğer", { exact: true }).click();
  await page.getByRole("textbox", { name: "Bölümlerde ara" }).fill("Döviz");
  await expect(page.getByRole("menuitem", { name: "Döviz" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
