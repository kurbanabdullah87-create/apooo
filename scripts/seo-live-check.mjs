import assert from "node:assert/strict";

const origin = process.env.SEO_ORIGIN || "https://workorapp.com";
const get = (path) => fetch(new URL(path, origin), { redirect: "manual", signal: AbortSignal.timeout(20000) });
const xmlResponse = await get("/sitemap.xml");
assert.equal(xmlResponse.status, 200, "Sitemap HTTP");
const xml = await xmlResponse.text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replaceAll("&amp;", "&"));
assert.ok(urls.length > 0 && new Set(urls).size === urls.length, "Sitemap URLs");
const failures = [];
const titles = new Set();
for (let i = 0; i < urls.length; i += 5) {
  await Promise.all(urls.slice(i, i + 5).map(async (url) => {
    try {
      assert.equal(new URL(url).origin, origin, "origin");
      const response = await get(url);
      assert.equal(response.status, 200, "HTTP");
      assert.ok(!/noindex/i.test(response.headers.get("x-robots-tag") || ""), "HTTP noindex");
      const html = await response.text();
      const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
      assert.ok(title && !titles.has(title), "missing or duplicate title");
      titles.add(title);
      assert.equal((html.match(/<h1(?:\s|>)/gi) || []).length, 1, "H1 count");
      assert.match(html, /<meta\s+[^>]*name=["']description["'][^>]*content=["'][^"']+/i, "description");
      assert.ok(html.includes('rel="canonical"') && html.includes('href="' + url + '"'), "canonical");
      assert.ok(!/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html), "HTML noindex");
    } catch (error) { failures.push(url + " " + error.message.split("\n")[0]); }
  }));
}
const robots = await get("/robots.txt");
assert.equal(robots.status, 200, "robots HTTP");
assert.ok((await robots.text()).includes(origin + "/sitemap.xml"), "robots sitemap");
console.log(JSON.stringify({ urls: urls.length, passed: urls.length - failures.length, failures }, null, 2));
if (failures.length) process.exitCode = 1;
