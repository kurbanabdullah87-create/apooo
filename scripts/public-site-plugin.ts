import { loadEnv, type Plugin } from "vite";
import { SITE_ORIGIN, SITE_NAME, SITE_ALTERNATE_NAME } from "../src/lib/site-seo";
import { editorialPages } from "../src/lib/seo-editorial";
import { renderSitemap } from "./generate-sitemap.mjs";
import { pageMetadata } from "../src/lib/seo-metadata";
import { escapePublicHtml, publicGuides, publicQuestions, renderEditorialPage, renderGuide, renderGuideIndex, renderPublicAbout, renderPublicFaq, renderPublicHome, renderPublicLegal, renderWageCalculator, siteDescription } from "../src/lib/public-site-content";

function publicOrigin(): string {
  return SITE_ORIGIN;
}

function structuredData(path: string): string {
  const origin = publicOrigin();
  const publisher = { "@context": "https://schema.org", "@type": "Organization", "@id": `${origin}/#publisher`, name: SITE_NAME, url: `${origin}/hakkimizda/`, logo: `${origin}/icon-512.png`, contactPoint: { "@type": "ContactPoint", contactType: "customer support", telephone: "+90 554 024 61 32", availableLanguage: "tr" } };
  const graph: Record<string, unknown>[] = [
    { "@type": "WebSite", "@id": `${origin}/#website`, name: SITE_NAME, alternateName: SITE_ALTERNATE_NAME, url: `${origin}/`, inLanguage: "tr", publisher: { "@id": `${origin}/#publisher` } },
    { "@type": "SoftwareApplication", "@id": `${origin}/#app`, name: SITE_NAME, alternateName: SITE_ALTERNATE_NAME, url: `${origin}/`, applicationCategory: "BusinessApplication", operatingSystem: "Android, Web", description: siteDescription, inLanguage: "tr" },
  ];
  const guide = publicGuides.find((entry) => path === `/rehber/${entry.slug}/`);
  if (path === "/blog/") graph.push({ "@type": "Blog", name: "Yevmiyelerim yazıları", url: `${origin}/blog/`, publisher: { "@id": `${origin}/#publisher` }, blogPost: publicGuides.map((entry) => ({ "@type": "BlogPosting", headline: entry.title, url: `${origin}/rehber/${entry.slug}/` })) });
  if (guide) graph.push({ "@type": "Article", headline: guide.title, description: guide.description, mainEntityOfPage: `${origin}${path}`, inLanguage: "tr", dateModified: "2026-02-16", author: { "@type": "Organization", name: SITE_NAME }, publisher: { "@id": `${origin}/#publisher` } });
  if (path !== "/") {
    const label = guide?.title ?? editorialPages.find((page) => page.path === path)?.heading ?? ({
      "/sss/": "Sık sorulanlar", "/rehber/": "Rehber", "/blog/": "Yazılar", "/hakkimizda/": "Hakkımızda",
      "/iletisim/": "İletişim", "/gizlilik": "Gizlilik", "/kullanim-sartlari": "Kullanım koşulları",
      "/hesap-sil": "Hesap silme", "/yevmiye-hesaplama/": "Yevmiye hesaplama",
    } as Record<string, string>)[path] ?? SITE_NAME;
    const items = [{ name: "Ana sayfa", item: `${origin}/` }, ...(guide ? [{ name: "Rehber", item: `${origin}/rehber/` }] : []), { name: label, item: `${origin}${path}` }];
    graph.push({ "@type": "BreadcrumbList", itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, ...item })) });
  }
  if (path === "/sss/") graph.push({ "@type": "FAQPage", mainEntity: publicQuestions.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
  if (path === "/yevmiye-hesaplama/") graph.push({ "@type": "WebPage", "@id": `${origin}${path}#page`, url: `${origin}${path}`, name: "Yevmiye hesaplama", inLanguage: "tr", isPartOf: { "@id": `${origin}/#website` } });
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
  return `<script type="application/ld+json">${JSON.stringify(publisher).replace(/</g, "\\u003c")}</script><script type="application/ld+json">${json}</script>`;
}

function socialImage(): string {
  return `<meta property="og:image" content="${publicOrigin()}/og-yevmiye-ve-finans.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Yevmiyelerim iş ve hesap yönetimi"><meta name="twitter:image" content="${publicOrigin()}/og-yevmiye-ve-finans.png">`;
}

function pageHtml(title: string, description: string, path: string, content: string): string {
  const origin = publicOrigin();
  const metadata = pageMetadata[path];
  title = metadata?.title ?? title;
  description = metadata?.description ?? description;
  const brandedTitle = title.startsWith(SITE_NAME) ? title : `${SITE_NAME} | ${title}`;
  const summary = description.length >= 140 ? description : `${description} Yevmiyelerim kullanım adımlarını, örnek kayıtları ve ilgili rehberleri inceleyin.`;
  return `<!doctype html><html lang="tr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0c1d20"><title>${escapePublicHtml(brandedTitle)}</title><meta name="description" content="${escapePublicHtml(summary)}"><meta name="robots" content="index,follow"><link rel="canonical" href="${origin}${path}"><meta property="og:title" content="${escapePublicHtml(brandedTitle)}"><meta property="og:description" content="${escapePublicHtml(summary)}"><meta property="og:url" content="${origin}${path}"><meta property="og:type" content="${path.startsWith("/rehber/") && path !== "/rehber/" ? "article" : "website"}"><meta property="og:site_name" content="${SITE_NAME}"><meta property="og:locale" content="tr_TR"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escapePublicHtml(brandedTitle)}"><meta name="twitter:description" content="${escapePublicHtml(summary)}"><link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">${socialImage()}${structuredData(path)}<link rel="stylesheet" href="/public-site.css"></head><body>${content}</body></html>`;
}

function publicPages() {
  return [
    ...editorialPages.map((page) => ({ path: page.path, title: page.title, description: page.description, content: renderEditorialPage(page) })),
    { path: "/yevmiye-hesaplama/", title: "Yevmiye hesaplama", description: "Günlük ücret, çalışılan gün, avans ve ödemelerle kalan yevmiyeyi ücretsiz hesaplayın.", content: renderWageCalculator() },
    { path: "/gizlilik", title: "Gizlilik ve KVKK", description: "Kişisel verilerin işlenmesi ve gizlilik tercihleri.", content: renderPublicLegal("privacy") },
    { path: "/kullanim-sartlari", title: "Kullanıcı sözleşmesi", description: "Yevmiyelerim kullanım şartları.", content: renderPublicLegal("terms") },
    { path: "/hesap-sil", title: "Hesap ve veri silme", description: "Hesap silme ve veri silme talebi adımları.", content: renderPublicLegal("deletion") },
    { path: "/iletisim/", title: "İletişim", description: "Yevmiyelerim destek ve iletişim kanalları.", content: renderPublicLegal("contact") },
    { path: "/rehber/", title: "Kullanım rehberleri", description: "Yevmiye, cari ve kasa takibi için pratik kullanım rehberleri.", content: renderGuideIndex() },
    { path: "/sss/", title: "Sık sorulan sorular", description: "Yevmiyelerim kullanımı ve hesap güvenliği hakkında yanıtlar.", content: renderPublicFaq() },
    { path: "/hakkimizda/", title: "Yevmiyelerim hakkında", description: "Yevmiyelerim uygulamasının amacı ve kullanım başlangıcı.", content: renderPublicAbout() },
    ...publicGuides.map((guide) => ({ path: `/rehber/${guide.slug}/`, title: guide.title, description: guide.description, content: renderGuide(guide) })),
  ];
}

export function publicSitePlugin(): Plugin {
  let verification: Record<string, string> = {};
  return {
    name: "public-site-content",
    configResolved(config) {
      verification = loadEnv(config.mode, config.envDir, "VITE_");
    },
    transformIndexHtml(html) {
      const google = verification.VITE_GOOGLE_SITE_VERIFICATION;
      const bing = verification.VITE_BING_SITE_VERIFICATION;
      if (google) html = html.replace(/<meta name="google-site-verification" content="[^"]*" \/>/, `<meta name="google-site-verification" content="${escapePublicHtml(google)}" />`);
      html = html.replace(/<meta name="msvalidate\.01" content="[^"]*" \/>/, bing ? `<meta name="msvalidate.01" content="${escapePublicHtml(bing)}" />` : "");
      return html.replace('<div id="root"></div>', `<div id="root">${renderPublicHome()}</div>`).replace("</head>", '<link rel="stylesheet" href="/public-site.css" />\n  </head>');
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = new URL(req.url || "/", "http://localhost").pathname;
        const page = publicPages().find((entry) => entry.path === path || (entry.path.endsWith("/") && entry.path.slice(0, -1) === path));
        if (!page || req.method !== "GET") return next();
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(pageHtml(page.title, page.description, page.path, page.content));
      });
    },
    generateBundle() {
      const pages = publicPages();
      for (const page of pages) this.emitFile({ type: "asset", fileName: page.path.endsWith("/") ? `${page.path.slice(1)}index.html` : `${page.path.slice(1)}.html`, source: pageHtml(page.title, page.description, page.path, page.content) });
      const origin = publicOrigin();
      const urls = ["/", ...pages.map((page) => page.path)];
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: renderSitemap(urls) });
      const privatePaths = ["/panel", "/auth", "/ayarlar", "/admin", "/isler", "/cari", "/yevmiye", "/kasa", "/banka", "/stok", "/ekipman", "/rapor", "/teklif", "/randevu", "/puantaj", "/giderler", "/doviz", "/yapay-zeka", "/odemelerim", "/metraj", "/sozlesme", "/saglik", "/rota", "/premium", "/plan", "/hava", "/gunluk", "/garanti", "/hesaplayici", "/tekrarlayan", "/tedarikci", "/alim", "/__supabase/", "/__rates"];
      const robotsRules = privatePaths.flatMap((path) => {
        const base = path.replace(/\/+$/, "");
        return [`Disallow: ${base}$`, `Disallow: ${base}/`, `Disallow: ${base}?`];
      });
      this.emitFile({ type: "asset", fileName: "robots.txt", source: `User-agent: *\nAllow: /\n${robotsRules.join("\n")}\nSitemap: ${origin}/sitemap.xml\n` });
    },
  };
}
