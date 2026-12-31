import { expect, test } from "@playwright/test";
import { mockLocalSession } from "./local-session";

test("çırak panel yerine kendi ödemelerine yönlendirilir", async ({ page, baseURL }) => {
  if (!baseURL || !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) {
    throw new Error("Yalnız yerel sunucu kullanılabilir.");
  }
  await mockLocalSession(page);
  await page.route("**/rest/v1/user_roles*", (route) => route.fulfill({
    headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,OPTIONS" },
    json: route.request().method() === "OPTIONS" ? [] : [{ role: "cirak" }],
  }));
  await page.goto("/panel");
  await expect(page).toHaveURL(/\/odemelerim(?:\?|$)/);
});
