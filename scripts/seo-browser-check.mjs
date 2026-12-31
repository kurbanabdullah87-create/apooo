import { chromium } from "@playwright/test";

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.addInitScript(() => {
    window.seoMetrics = { lcp: 0, cls: 0 };
    try {
      new PerformanceObserver((list) => { for (const e of list.getEntries()) window.seoMetrics.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.seoMetrics.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    } catch {}
  });
  const response = await page.goto(process.env.SEO_ORIGIN || "https://workorapp.com/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(1500);
  const metrics = await page.evaluate(() => ({
    ...window.seoMetrics,
    domContentLoaded: performance.getEntriesByType("navigation")[0]?.domContentLoadedEventEnd,
    jsTransferBytes: performance.getEntriesByType("resource").filter((r) => /\.js(?:\?|$)/.test(r.name)).reduce((sum, r) => sum + r.transferSize, 0),
    overflow: document.documentElement.scrollWidth > innerWidth,
    h1: document.querySelectorAll("h1").length,
  }));
  const login = page.getByRole("link", { name: /Giriş yap/i }).first();
  const loginVisible = await login.isVisible();
  await login.click();
  await page.waitForURL(/\/auth(?:[/?#]|$)/, { timeout: 15000 });
  console.log(JSON.stringify({ status: response?.status(), mobile: metrics, loginVisible, loginPath: new URL(page.url()).pathname, inp: "field data unavailable" }, null, 2));
  if (!response?.ok() || metrics.overflow || metrics.h1 !== 1 || !loginVisible) process.exitCode = 1;
} finally { await browser.close(); }
