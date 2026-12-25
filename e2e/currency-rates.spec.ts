import { test, expect } from "@playwright/test";
import { mockLocalSession } from "./local-session";

test("currency uses the allowed provider and refreshes past the cache", async ({ page }) => {
  await mockLocalSession(page);
  let calls = 0;
  await page.route("https://api.frankfurter.dev/**", async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.has("from")) return route.fulfill({ json: [] });
    calls++;
    return route.fulfill({ json: ["TRY", "EUR", "GBP", "CHF"].map(quote => ({
      base: "USD", quote, date: "2026-12-25", rate: quote === "TRY" ? (calls === 1 ? 51 : 52) : 0.9,
    })) });
  });
  await page.goto("/doviz");
  const converter = page.getByRole("region", { name: "Döviz kurları" });
  await expect(converter).toContainText("51,00");
  await converter.getByRole("button", { name: "Kuru yenile" }).click();
  await expect(converter).toContainText("52,00");
  expect(calls).toBeGreaterThanOrEqual(2);
});
