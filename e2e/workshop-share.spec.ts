import { test, expect } from "@playwright/test";
const token = "00000000-0000-4000-a000-000000000001";
test("a revoked share never displays a job", async ({ page }) => {
  await page.route("**/rest/v1/rpc/workshop_open", (route) => route.fulfill({ json: null }));
  await page.goto("/paylasim#" + token);
  await expect(page.getByText(/bağlantı kullanılamıyor/)).toBeVisible();
});
test("a survey accepts a single response", async ({ page }) => {
  let accepted = false;
  await page.route("**/rest/v1/rpc/workshop_open", (route) =>
    route.fulfill({
      json: {
        kind: "survey",
        title: "Boyama",
        state: null,
        image: null,
        balance: null,
        expires: new Date(Date.now() + 3600000).toISOString(),
        answered: accepted,
      },
    }),
  );
  await page.route("**/rest/v1/rpc/workshop_feedback", (route) => {
    expect(route.request().postDataJSON()).toEqual({ link: token, stars: 4, message: "" });
    accepted = true;
    return route.fulfill({ json: true });
  });
  await page.goto("/paylasim#" + token);
  await page.getByRole("button", { name: "4 ★" }).click();
  await expect(page.getByText(/Yanıt alındı/)).toBeVisible();
  await expect(page.getByRole("button", { name: "4 ★" })).toHaveCount(0);
});
