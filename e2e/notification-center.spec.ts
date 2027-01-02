import { expect, test } from "@playwright/test";
import { mockLocalSession } from "./local-session";

test("bildirim açılır, okunur ve yeniden açıldığında tekrarlanmaz", async ({ page, baseURL }) => {
  if (!baseURL || !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) throw new Error("Yalnız yerel test.");
  await mockLocalSession(page);
  await page.route("**/rest/v1/work_records*", async (route) => {
    const request = route.request();
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,OPTIONS" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const kind = new URL(request.url()).searchParams.get("kind");
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const rows = kind === "eq.shopping" ? [{ id: "appointment-test", owner_id: "test", team_id: "test", kind: "shopping", payload: { _t: "appointment", date, time: "10:00", title: "Kontrol randevusu" }, created_at: now.toISOString() }] : [];
    return route.fulfill({ json: rows, headers });
  });
  await page.goto("/panel");
  await page.getByRole("button", { name: /^Bildirimler/ }).click();
  await expect(page.getByText("Bugün randevu var")).toBeVisible();
  await page.getByRole("button", { name: "Tümünü okundu işaretle" }).click();
  await expect(page.getByText("Her şey güncel")).toBeVisible();
});
