import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { origin, home, features, featurePath, renderLanding } from "../src/seo/content.mjs";

const output = resolve(".native-dist");
const directory = resolve(output, "seo");
await mkdir(directory, { recursive: true });
const escape = (value) => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function metadata(page, url) {
  return `<title>${escape(page.title)}</title>
    <meta name="description" content="${escape(page.description)}">
    <meta name="robots" content="index,follow">
    <link rel="canonical" href="${escape(url)}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Workor">
    <meta property="og:title" content="${escape(page.title)}">
    <meta property="og:description" content="${escape(page.description)}">
    <meta property="og:url" content="${escape(url)}">
    <meta name="twitter:card" content="summary">
    <meta name="twitter:title" content="${escape(page.title)}">
    <meta name="twitter:description" content="${escape(page.description)}">`;
}
const index = await readFile(resolve(output, "index.html"), "utf8");
if (!/<title>[^<]*<\/title>/i.test(index) || !index.includes('<div id="root"></div>'))
  throw new Error("SEO: production HTML template has changed.");
const homeHtml = index.replace(/<title>[^<]*<\/title>/i, metadata(home, origin + "/"))
  .replace('<div id="root"></div>', `<div id="root">${renderLanding()}</div>`);
await writeFile(resolve(directory, "home.html"), homeHtml);
for (const page of features) {
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    ${metadata({ ...page, title: page.title + " | Workor" }, origin + featurePath(page.slug))}
    <link rel="stylesheet" href="/workor-seo.css"></head>
    <body class="workor-document">${renderLanding(page)}</body></html>`;
  await writeFile(resolve(directory, page.slug + ".html"), html);
}
const urls = [origin + "/", ...features.map(page => origin + featurePath(page.slug))];
await writeFile(resolve(directory, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url => `<url><loc>${escape(url)}</loc></url>`).join("")}</urlset>`);
await writeFile(resolve(directory, "robots.txt"), `User-agent: *
Allow: /
Disallow: /auth
Disallow: /panel
Sitemap: ${origin}/sitemap.xml
`);
console.log(`[seo] Published ${urls.length} public pages and sitemap.`);
