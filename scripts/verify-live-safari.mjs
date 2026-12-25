import { webkit, devices } from "@playwright/test";

const browser = await webkit.launch();
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();
const base = process.env.BASE_URL || "https://sahav2full.vercel.app";
const errors = [];
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => { if (message.type() === "error" && /content security policy|refused to execute/i.test(message.text())) errors.push(message.text()); });
try {
  for (const path of ["/", "/auth", "/panel", "/auth/callback", "/gizlilik-politikasi", "/"]) {
    const response = await page.goto(base + path, { waitUntil: "load", timeout: 30000 });
    await page.waitForTimeout(700);
    const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker?.controller));
    const rendered = await page.locator("#root").evaluate(root => root.childElementCount > 0);
    console.log(JSON.stringify({ test: path, status: response?.status(), controlled, rendered }));
    if (response?.status() !== 200 || !rendered) process.exitCode = 1;
  }
  await context.setOffline(true);
  try {
    const response = await page.goto(base + "/offline-check", { waitUntil: "domcontentloaded", timeout: 25000 });
    const title = await page.title();
    const fallback = /çevrimdışı/i.test(title) && await page.getByText("Tekrar dene", { exact: true }).count() > 0;
    console.log(JSON.stringify({ test: "offline", status: response?.status(), title, fallback }));
    if (!fallback) process.exitCode = 1;
  } catch (error) {
    console.log(JSON.stringify({ test: "offline", error: error.message.split("\n")[0] }));
    process.exitCode = 1;
  }
  await context.setOffline(false);
  const [response] = await Promise.all([
    page.waitForNavigation({ waitUntil: "load", timeout: 30000 }),
    page.getByRole("link", { name: "Tekrar dene" }).click(),
  ]);
  await page.waitForTimeout(700);
  console.log(JSON.stringify({ test: "reconnect via retry", status: response?.status(), title: await page.title(), errors }));
  if (response?.status() !== 200 || errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
