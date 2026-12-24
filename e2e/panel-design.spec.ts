import { test, expect } from "@playwright/test";
import { mockLocalSession } from "./local-session";

test("panel quick actions fit a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await mockLocalSession(page);
  await page.route("**/rest/v1/customers*", async route => {
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,apikey,x-client-info,accept,accept-profile,content-type,prefer", "access-control-allow-methods": "GET,OPTIONS" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const customers = [
      { id: "22222222-2222-4222-8222-222222222222", name: "Yılmaz Yapı" },
      { id: "33333333-3333-4333-8333-333333333333", name: "Mavi Mimarlık" },
    ].map(c => ({ ...c, email: null, phone: null, address: null, rating: null, notes: null, credit_limit: 0, payment_due_days: 30, is_blocked: false, latitude: null, longitude: null, created_at: "2026-01-01T00:00:00Z" }));
    return route.fulfill({ headers, json: customers });
  });
  await page.goto("/panel");
  await expect(page.getByRole("heading", { name: "Para kısayolları" })).toBeVisible({ timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await expect(page.getByRole("button", { name: "Yılmaz Yapı için tahsilat al" })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  if (process.env.PANEL_PREVIEW_PATH) await page.screenshot({ animations: "disabled", path: process.env.PANEL_PREVIEW_PATH });
  await page.getByRole("button", { name: "Tahsilat al", exact: true }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("combobox").first().click();
  await page.getByRole("option", { name: "Yılmaz Yapı" }).click();
  await page.getByRole("dialog").locator('input[inputmode="decimal"]').first().fill("1250");
  page.once("dialog", dialog => void dialog.accept());
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Yılmaz Yapı için tahsilat al" }).click();
  const dialog = page.getByRole("dialog", { name: "Tahsilat ekle" });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(el => el.closest(".app-dialog-backdrop")?.parentElement === document.body)).toBe(true);
  const amount = dialog.locator('input[inputmode="decimal"]').first();
  await amount.fill("1250");
  await expect(amount).toHaveValue("1250");
  const save = dialog.getByRole("button", { name: "Kaydet" });
  await expect(save).toBeInViewport();
  expect(await save.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  })).toBe(true);
});
