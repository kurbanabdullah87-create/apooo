import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";

const source = ".cloudflare-dist";
const target = ".public-landing-dist";
const app = "https://workorapp.com";
const origin = process.env.PUBLIC_SITE_URL || app;
const pages = [
  "index.html", "blog/index.html", "rehber/index.html", "sss/index.html", "hakkimizda/index.html",
  "rehber/yevmiye-takibi/index.html", "rehber/cari-hesap-takibi/index.html",
  "rehber/gider-ve-kasa/index.html", "rehber/is-planlama/index.html",
];
for (const page of pages) {
  let html = readFileSync(join(source, page), "utf8");
  if (page === "index.html") {
    const head = html.slice(0, html.indexOf("</head>"));
    const metadata = [...head.matchAll(/<(?:title>[\s\S]*?<\/title>|meta (?:name="description"|property="og:[^"]+")[^>]*>|link rel="canonical"[^>]*>|script type="application\/ld\+json">[\s\S]*?<\/script>)/g)].map((m) => m[0]).join("");
    const body = html.slice(html.indexOf('<div class="public-site">'), html.indexOf('<script src="/boot-watchdog.js">')).trim().replace(/<\/div>$/, "");
    html = `<!doctype html><html lang="tr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">${metadata}<link rel="stylesheet" href="/public-site.css"></head><body>${body}</body></html>`;
  }
  html = html.replaceAll(app, origin).replaceAll('href="/auth"', `href="${app}/auth"`);
  const output = join(target, page);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, html);
}
for (const file of ["public-site.css", "yevmiye-icon-96.png", "yevmiye-icon-512.png", "favicon.ico", "favicon.svg"]) {
  mkdirSync(target, { recursive: true });
  copyFileSync(join(source, file), join(target, file));
}
writeFileSync(join(target, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
writeFileSync(join(target, "_headers"), "/*\n  X-Content-Type-Options: nosniff\n  X-Robots-Tag: index, follow\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Content-Security-Policy: default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'\n");
writeFileSync(join(target, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((page) => `<url><loc>${origin}/${page === "index.html" ? "" : page.replace(/index\.html$/, "")}</loc></url>`).join("")}</urlset>`);
const documents = Object.fromEntries(pages.map((page) => [
  page === "index.html" ? "/" : `/${page.replace(/index\.html$/, "")}`,
  readFileSync(join(target, page), "utf8"),
]));
writeFileSync("cloudflare/public-landing-pages.generated.mjs", `export default ${JSON.stringify(documents)};\n`);
