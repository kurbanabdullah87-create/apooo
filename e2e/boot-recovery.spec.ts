import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  await page.route("**/__boot-recovery-fixture?*", async (route) => {
    const mode = new URL(route.request().url()).searchParams.get("mode");
    const content =
      mode === "shell"
        ? '<div data-saha-shell><main class="app-workspace"></main></div>'
        : mode === "ready"
          ? '<div data-saha-shell><main class="app-workspace"><h1>Hazır</h1></main></div>'
          : "";
    const missing =
      mode === "missing" ? '<script type="module" src="/assets/missing-fixture.js"></script>' : "";
    await route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="root">${content}</div><script src="/boot-watchdog.js"></script>${missing}</body></html>`,
    });
  });
});

test("recovers when the root remains empty", async ({ page }) => {
  await page.goto("/__boot-recovery-fixture?mode=empty");
  await page.clock.runFor(6500);
  await expect(
    page.getByRole("alert").getByRole("heading", { name: "Uygulama açılamadı" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Yeniden dene" })).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("saha-last-crash") || "{}").kind),
  ).toBe("empty-root");
});

test("recovers when the workspace stays empty", async ({ page }) => {
  await page.goto("/__boot-recovery-fixture?mode=shell");
  await page.clock.runFor(4500);
  await expect(page.getByRole("alert")).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("saha-last-crash") || "{}").kind),
  ).toBe("blank-content");
});

test("keeps a rendered workspace visible", async ({ page }) => {
  await page.goto("/__boot-recovery-fixture?mode=ready");
  await page.clock.runFor(8000);
  await expect(page.getByRole("heading", { name: "Hazır" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("offers recovery after a missing application chunk", async ({ page }) => {
  let missingRequests = 0;
  await page.route("**/assets/missing-fixture.js", async (route) => {
    missingRequests++;
    await route.fulfill({ status: 404, contentType: "application/javascript", body: "" });
  });
  await page.goto("/__boot-recovery-fixture?mode=missing");
  await page.clock.runFor(6500);
  expect(missingRequests).toBe(1);
  await expect(page.getByRole("button", { name: "Yeniden dene" })).toBeVisible();
});

test("retry reloads the document", async ({ page }) => {
  await page.goto("/__boot-recovery-fixture?mode=empty");
  await page.clock.runFor(6500);
  const [request] = await Promise.all([
    page.waitForRequest(
      (candidate) =>
        candidate.isNavigationRequest() &&
        candidate.frame() === page.mainFrame() &&
        new URL(candidate.url()).pathname === "/__boot-recovery-fixture",
    ),
    page.getByRole("button", { name: "Yeniden dene" }).click(),
  ]);
  expect(request.url()).toContain("mode=empty");
});

test("removes recovery when the workspace renders later", async ({ page }) => {
  await page.goto("/__boot-recovery-fixture?mode=shell");
  await page.clock.runFor(4500);
  await expect(page.getByRole("alert")).toBeVisible();
  await page.evaluate(() => {
    const main = document.querySelector("main.app-workspace");
    if (main) main.textContent = "İçerik hazır";
  });
  await page.clock.runFor(1100);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("İçerik hazır")).toBeVisible();
});
