import { expect, test } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";

let server: Server;
let origin: string;

test.beforeAll(async () => {
  const worker = readFileSync("public/sw.js", "utf8");
  server = createServer((req, res) => {
    if (req.url === "/sw.js") {
      res.writeHead(200, { "Content-Type": "application/javascript", "Cache-Control": "no-store" }).end(worker);
    } else if (req.url === "/redirect") {
      res.writeHead(308, { Location: "/panel" }).end();
    } else if (req.url === "/offline.js") {
      res.writeHead(200, { "Content-Type": "application/javascript" }).end("");
    } else {
      res.writeHead(200, { "Content-Type": "text/html" }).end("<!doctype html><title>Test</title><main>Sayfa</main>");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
});

test.afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test("etkin worker ile çevrimiçi yönlendirmeyi tarayıcı tamamlar", async ({ page }) => {
  await page.goto(origin);
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const response = await page.goto(origin + "/redirect");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(origin + "/panel");
  await expect(page.getByText("Sayfa")).toBeVisible();
});
