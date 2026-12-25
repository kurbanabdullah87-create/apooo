import { webkit, devices } from "@playwright/test";

const browser = await webkit.launch();
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();
const failures = [];
const base = process.env.BASE_URL || "https://sahav2full.vercel.app";
page.on("pageerror", error => failures.push("pageerror " + error.message));
page.on("console", message => { if (message.type() === "error") failures.push("console " + message.text().slice(0, 180)); });
page.on("requestfailed", request => failures.push("request " + new URL(request.url()).pathname + " " + request.failure()?.errorText));
page.on("response", response => {
  if (response.status() >= 400) failures.push("http " + response.status() + " " + new URL(response.url()).pathname);
});
for (const path of ["/", "/gizlilik-politikasi", "/kullanim-kosullari", "/hesap-silme", "/auth/callback", "/panel", "/"]) {
  try {
    const response = await page.goto(base + path, { waitUntil: "load", timeout: 25000 });
    await page.waitForTimeout(1000);
    console.log(JSON.stringify({ path, status: response?.status(), title: await page.title(),
      controller: await page.evaluate(() => Boolean(navigator.serviceWorker?.controller)), failures: failures.splice(0) }));
  } catch (error) {
    console.log(JSON.stringify({ path, error: error.message.split("\n")[0], failures: failures.splice(0) }));
  }
}
await browser.close();
