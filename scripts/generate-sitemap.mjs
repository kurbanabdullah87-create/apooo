import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const origin = "https://workorapp.com";
// Date of the latest shared public-page content revision.
export const contentUpdated = "2026-12-31";

export function renderSitemap(paths) {
  const unique = [...new Set(paths)];
  for (const path of unique) {
    if (!path.startsWith("/") || path.includes("?") || path.includes("..")) throw new Error("Invalid sitemap path");
  }
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${unique.map((path) => `<url><loc>${origin}${path}</loc><lastmod>${contentUpdated}</lastmod></url>`).join("")}</urlset>`;
}

export function collectPublicPaths() {
  const content = readFileSync("src/lib/public-site-content.ts", "utf8");
  const editorial = readFileSync("src/lib/seo-editorial.ts", "utf8") + readFileSync("src/lib/seo-feature-pages.ts", "utf8");
  const guides = content.slice(content.indexOf("export const publicGuides"), content.indexOf("export const publicQuestions"));
  const slugs = [...guides.matchAll(/slug: "([a-z0-9-]+)"/g)].map((match) => `/rehber/${match[1]}/`);
  const pages = [...editorial.matchAll(/path: "(\/[a-z0-9-]+\/)"/g)].map((match) => match[1]);
  return ["/", "/yevmiye-hesaplama/", "/puantaj-hesaplama/", "/fazla-mesai-hesaplama/", "/gizlilik", "/kullanim-sartlari", "/hesap-sil", "/iletisim/", "/rehber/", "/sss/", "/hakkimizda/", ...pages, ...slugs];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync("public/sitemap.xml", renderSitemap(collectPublicPaths()));
}
