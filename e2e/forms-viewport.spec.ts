import { expect, test } from "@playwright/test";
import { mockLocalSession } from "./local-session";

test.use({ channel: "chrome", viewport: { width: 360, height: 640 }, serviceWorkers: "block" });
test.setTimeout(30_000);

const cases = [
  { name: "müşteri", path: "/cari/yeni" },
  { name: "iş", path: "/isler", open: "İş ekle" },
  { name: "randevu", path: "/randevu", open: "Yeni randevu" },
  { name: "teklif", path: "/teklif" },
  { name: "işyeri", path: "/yevmiye", open: "İşyeri ekle" },
  { name: "çalışma", path: "/yevmiye", open: "Çalışma ekle" },
  { name: "toplu yevmiye", path: "/yevmiye", open: "Toplu yevmiye" },
  { name: "tahsilat", path: "/panel", open: "Hızlı ekle", next: "Tahsilat / Gelir" },
  { name: "gider", path: "/panel", open: "Hızlı ekle", next: "Gider" },
  { name: "borç", path: "/borc", open: "Yeni kayıt" },
  { name: "kredi kartı", path: "/borc", open: "Kredi Kartı Taksitleri", next: "Kart ekle" },
  { name: "ekipman stok", path: "/ekipman", open: "Stok", next: "Stok kalemi" },
  { name: "stok ürünü", path: "/stok" },
  { name: "stok hareketi", path: "/stok" },
  { name: "tekrarlayan", path: "/tekrarlayan" },
];
for (const item of cases) {
  test(item.name + " son alan ve kaydet erişimi", async ({ page, baseURL }) => {
    if (!baseURL || !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) throw new Error("Yalnız yerel sunucu kullanılabilir.");
    await mockLocalSession(page);
    await page.goto(item.path);
    if (item.name === "işyeri") await page.getByRole("button", { name: "İşyeri", exact: true }).click();
    if (item.open) await page.getByRole("button", { name: item.open, exact: true }).first().click();
    if (item.next) await page.getByRole("button", { name: item.next, exact: true }).click();
    if (item.name === "iş") await page.getByRole("radio", { name: "Makinesiz iş" }).check();
    const forms = page.locator("form").filter({ has: page.locator("input, textarea, select") });
    const form = item.name === "stok ürünü" ? forms.first() : forms.last();
    await expect(form).toBeVisible();
    for (const details of await form.locator("details:not([open])").all()) {
      await details.locator("summary").first().click();
    }
    const last = form.locator("input:not([type=hidden]):visible, textarea:visible, select:visible").last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    await last.focus();
    await page.setViewportSize({ width: 360, height: 420 });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    const saveName: Record<string, string> = { teklif: "Taslak kaydet", borç: "Kaydet ve taksit planı oluştur", "kredi kartı": "Kartı kaydet", "stok ürünü": "Ürün kaydet", "stok hareketi": "Hareket kaydet", tekrarlayan: "Düzenli kayıt ekle" };
    const save = page.getByRole("button", { name: saveName[item.name] ?? "Kaydet", exact: true }).last();
    await save.scrollIntoViewIfNeeded();
    await expect(save).toBeVisible();
    await expect(save).toBeInViewport();
  });
}
