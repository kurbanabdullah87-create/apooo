import { expect, test, type Page } from "@playwright/test";
import { mockLocalSession } from "./local-session";

const id = "11111111-1111-4111-8111-111111111111";
async function withBusinessFixtures(page: Page) {
  await mockLocalSession(page);
  const today = new Date().toISOString().slice(0, 10);
  const later = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  await page.route("**/rest/v1/**", async route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() !== "GET") return route.fallback();
    const common = { id, owner_id: id, team_id: id, profile_id: id, created_at: today + "T12:00:00Z" };
    const table = url.pathname.split("/").pop();
    const data = table === "work_records" ? (url.searchParams.get("kind") === "eq.job" ? [
      { ...common, kind: "job", payload: { title: "Banyo montaj", status: "Tamamlandı", price: 1200, material_cost: 400, customer_id: id, date: today, warranty_until: later } },
    ] : []) : table === "customers" ? [{ id, name: "Test Müşteri", email: null, phone: "5551234567", address: null, rating: null, notes: null, credit_limit: 0, payment_due_days: 15, is_blocked: false, latitude: null, longitude: null, created_at: today }] :
      table === "transactions" ? [{ id, customer_id: id, kind: "payment", amount: 500, material_cost: 0, vat_rate: 0, occurred_on: today, description: "Montaj" }] :
      table === "debt_records" ? [{ id, direction: "receivable" }] :
      table === "debt_installments" ? [{ id, debt_id: id, amount: 300, paid_amount: 100, due_on: later, installment_no: 1 }] : null;
    if (!data) return route.fallback();
    const single = request.headers()["accept"]?.includes("vnd.pgrst.object");
    return route.fulfill({ json: single ? data[0] ?? null : data, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
  });
}

test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });

test("dashboard actions, warranty link and scheduled cash flow", async ({ page }) => {
  await withBusinessFixtures(page);
  await page.goto("/panel");
  await expect(page.getByText(/garantinin süresi 30 gün içinde doluyor/)).toBeVisible();
  await page.getByRole("button", { name: /Nakit akışı görünümü/ }).click();
  await expect(page.getByText("Beklenen giriş")).toBeVisible();
  await page.getByRole("button", { name: "7 gün" }).click();
  await expect(page.getByRole("button", { name: "7 gün" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Hızlı işlem ekle" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Yeni iş" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText(/garantinin süresi 30 gün içinde doluyor/).click();
  await expect(page).toHaveURL(/\/garanti/);
});

test("historical price advice can populate material and margin", async ({ page }) => {
  await withBusinessFixtures(page);
  await page.goto("/hesaplayici");
  await page.getByLabel("İş / şablon adı").fill("Banyo montaj");
  await expect(page.getByText("Geçmiş işlerden fiyat önerisi")).toBeVisible();
  await page.getByRole("button", { name: "Malzemeye uygula" }).click();
  await expect(page.getByLabel("Malzeme maliyeti")).toHaveValue("400");
  await page.getByRole("button", { name: "Önerilen marjı uygula" }).click();
  await expect(page.getByLabel("İstenen kâr marjı (%)")).toHaveValue("67");
});

test("customer history and amount search are reachable", async ({ page }) => {
  await withBusinessFixtures(page);
  await page.goto("/cari/" + id);
  await expect(page.getByLabel("Müşteri geçmişi")).toBeVisible();
  await page.getByText("Son finans hareketleri").click();
  await expect(page.getByText(/Tahsilat ·/).first()).toBeVisible();
  await page.getByRole("button", { name: /Ara: müşteri/ }).click();
  await page.getByRole("searchbox").fill("500");
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Montaj/ })).toBeVisible();
});

test("customer job opens the matching job", async ({ page }) => {
  await withBusinessFixtures(page);
  await page.goto("/cari/" + id);
  await page.getByRole("button", { name: /Banyo montaj/ }).click();
  await expect(page).toHaveURL(new RegExp("/isler\\?job=" + id));
  await expect(page.locator("#job-" + id)).toBeVisible();
});

for (const success of [true, false]) {
  test("expense save " + (success ? "confirms server write" : "keeps form on permission error"), async ({ page }) => {
    await withBusinessFixtures(page);
    let writes = 0;
    await page.route("**/rest/v1/expenses*", async route => {
      if (route.request().method() !== "POST") return route.fallback();
      writes++;
      const row = route.request().postDataJSON();
      return route.fulfill({
        status: success ? 201 : 403,
        json: success ? [{ id: row.id }] : { code: "42501", message: "İzin reddedildi", details: null, hint: null },
        headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
      });
    });
    await page.goto("/panel");
    await page.getByRole("button", { name: "Hızlı işlem ekle" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Gider", exact: true }).click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Tutar (TL)").fill("125");
    await form.getByRole("button", { name: "Kaydet" }).click();
    if (success) await expect(page.getByText("Kaydedildi.", { exact: true })).toBeVisible();
    else {
      await expect(page.getByText(/Kaydedilemedi:.*İzin reddedildi/)).toBeVisible();
      await expect(form).toBeVisible();
    }
    expect(writes).toBe(1);
  });
}
