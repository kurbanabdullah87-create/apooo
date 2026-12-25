import { expect, test } from "@playwright/test";
import { mockLocalSession } from "./local-session";

for (const width of [320, 360, 390, 430]) {
  test(`finans kartı ${width}px genişlikte okunur`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 844 });
    await mockLocalSession(page);
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/rest/v1/transactions" && route.request().method() === "GET") {
        const now = new Date().toISOString().slice(0, 10);
        return route.fulfill({
          json: [{ id: "11111111-1111-4111-8111-111111111112", customer_id: "11111111-1111-4111-8111-111111111111", kind: "debt", amount: 542, material_cost: 0, vat_rate: 0, occurred_on: now, description: "Test" }],
          headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
        });
      }
      if (process.env.LIVE_LAYOUT_CHECK === "1" && url.origin === new URL(baseURL!).origin &&
          ["GET", "HEAD"].includes(route.request().method())) return route.continue();
      return route.fallback();
    });
    await page.goto("/panel");
    for (const text of [/Dönemde kaydedilen borçlar/, /finans ve yevmiye satırı/]) {
      const paragraph = page.getByText(text);
      await expect(paragraph).toBeVisible();
      const box = await paragraph.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThan(120);
      expect(await paragraph.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy();
    }
  });
}
