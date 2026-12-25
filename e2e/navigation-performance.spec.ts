import { test, expect } from "@playwright/test";
import { mockLocalSession } from "./local-session";

test.use({ channel: "chrome", serviceWorkers: "block", viewport: { width: 360, height: 640 } });
test("local panel startup and jobs navigation timings", async ({ browser, baseURL }) => {
  if (!baseURL || !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) throw new Error("Local server required.");
  const samples: Array<{ startup: number; tab: number }> = [];
  for (let i = 0; i < 3; i++) {
    const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 640 }, serviceWorkers: "block" });
    const page = await context.newPage();
    await mockLocalSession(page);
    const start = Date.now();
    await page.goto("/panel");
    await expect(page.getByRole("heading", { name: "Bugün", exact: true })).toBeVisible();
    const startup = Date.now() - start;
    const tabStart = Date.now();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("saha-navigate", { detail: "/isler" })));
    await expect(page.getByRole("heading", { name: "İşler", exact: true })).toBeVisible();
    samples.push({ startup, tab: Date.now() - tabStart });
    await context.close();
  }
  console.log("PERF_MS " + JSON.stringify(samples));
});
