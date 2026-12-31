import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const dir = process.argv[2] ?? JSON.parse(readFileSync("wrangler.jsonc", "utf8")).assets.directory;
const sitemap = readFileSync(resolve(dir, "sitemap.xml"), "utf8");
const robots = readFileSync(resolve(dir, "robots.txt"), "utf8");
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]));
const errors = [];
if (!robots.includes("Sitemap: https://workorapp.com/sitemap.xml")) errors.push("Sitemap robots");
const paths = new Set(urls.map((url) => url.pathname));
for (const url of urls) {
  if (url.origin !== "https://workorapp.com") errors.push(`Origin ${url.pathname}`);
  const path = url.pathname;
  const file = path === "/" ? "index.html" : path.endsWith("/") ? `${path.slice(1)}index.html` : `${path.slice(1)}.html`;
  if (!existsSync(resolve(dir, file))) { errors.push(`Missing ${file}`); continue; }
  const html = readFileSync(resolve(dir, file), "utf8");
  if ((html.match(/<h1(?:\s|>)/g) ?? []).length !== 1) errors.push(`H1 ${path}`);
  if (!html.includes(`rel="canonical" href="${url.origin}${path}"`)) errors.push(`Canonical ${path}`);
  if (html.includes('name="robots" content="noindex')) errors.push(`Noindex ${path}`);
  for (const match of html.matchAll(/href="(\/[^"#?]*)"/g)) {
    const href = match[1];
    if (href === "/auth" || paths.has(href) || existsSync(resolve(dir, href.slice(1)))) continue;
    errors.push(`Link ${path} -> ${href}`);
  }
  if (["/", "/ozellikler/", "/cirak-odeme-takibi/", "/yevmiye-programi/", "/cari-takip/", "/avans-maas-takibi/", "/sss/"].includes(path)) {
    const words = (html.match(/<main[\s\S]*?<\/main>/)?.[0] ?? "").replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
    console.log(`${path} ${words} kelime`);
    if (words < 500) errors.push(`500 kelime altında ${path}`);
  }
}
if (errors.length) { console.error(errors.join("\n")); process.exitCode = 1; }
else console.log(`${urls.length} açık URL, canonical, H1 ve iç bağlantılar doğrulandı.`);
