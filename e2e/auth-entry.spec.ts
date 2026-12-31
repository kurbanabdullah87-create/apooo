import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) {
  test(`ana adres giriş akışını açar · ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Hesabına giriş yap" })).toBeVisible();
    await expect(page.locator(".public-site:visible")).toHaveCount(0);
    await expect(page.getByLabel("E-posta adresi")).toBeVisible();
    await expect(page.getByLabel("Şifre", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Hesap oluştur", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Hesap oluştur" })).toBeVisible();
    await page.getByRole("button", { name: "Giriş yap", exact: true }).click();
    await page.getByRole("button", { name: "Şifremi unuttum" }).click();
    await expect(page.getByRole("heading", { name: "Şifreni yenile" })).toBeVisible();
    await page.getByRole("button", { name: "Giriş ekranına dön" }).click();
    await page.getByRole("button", { name: "Çırak / eleman girişi" }).click();
    await expect(page.getByLabel("Kullanıcı adı", { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });
}
