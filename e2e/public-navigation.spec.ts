import { expect, test } from "@playwright/test";

test("public pages navigate without a document reload", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/gizlilik");
  await expect(
    page.getByRole("heading", { name: "Gizlilik ve KVKK Aydınlatma Metni" }),
  ).toBeVisible();
  const navigationCount = await page.evaluate(
    () => performance.getEntriesByType("navigation").length,
  );

  for (let index = 0; index < 10; index++) {
    const terms = index % 2 === 0;
    await page
      .getByRole("link", { name: terms ? "Kullanım şartları" : "Gizlilik ve KVKK metni" })
      .click();
    await expect(
      page.getByRole("heading", {
        name: terms ? "Kullanım Şartları" : "Gizlilik ve KVKK Aydınlatma Metni",
      }),
    ).toBeVisible();
  }

  expect(await page.evaluate(() => performance.getEntriesByType("navigation").length)).toBe(
    navigationCount,
  );
  expect(errors).toEqual([]);
});
