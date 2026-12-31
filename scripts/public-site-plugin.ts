import type { Plugin } from "vite";
import { escapePublicHtml, publicGuides, publicQuestions, renderGuide, renderGuideIndex, renderPublicAbout, renderPublicBlog, renderPublicFaq, siteDescription } from "../src/lib/public-site-content";

function publicOrigin(): string {
  const url = new URL(process.env.PUBLIC_SITE_URL || "https://workorapp.com");
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("PUBLIC_SITE_URL must be an HTTPS origin.");
  }
  return url.origin;
}

function structuredData(path: string): string {
  const origin = publicOrigin();
  const publisher = { "@context": "https://schema.org", "@type": "Organization", "@id": `${origin}/#publisher`, name: "Yevmiyelerim", url: `${origin}/hakkimizda/`, logo: `${origin}/icon-512.png`, contactPoint: { "@type": "ContactPoint", contactType: "customer support", telephone: "+90 554 024 61 32", availableLanguage: "tr" } };
  const graph: Record<string, unknown>[] = [
    { "@type": "WebSite", "@id": `${origin}/#website`, name: "Yevmiyelerim", url: `${origin}/`, inLanguage: "tr", publisher: { "@id": `${origin}/#publisher` } },
    { "@type": "SoftwareApplication", "@id": `${origin}/#app`, name: "Yevmiyelerim", url: `${origin}/`, applicationCategory: "BusinessApplication", description: siteDescription, inLanguage: "tr" },
  ];
  const guide = publicGuides.find((entry) => path === `/rehber/${entry.slug}/`);
  if (path === "/blog/") graph.push({ "@type": "Blog", name: "Yevmiyelerim yazıları", url: `${origin}/blog/`, publisher: { "@id": `${origin}/#publisher` }, blogPost: publicGuides.map((entry) => ({ "@type": "BlogPosting", headline: entry.title, url: `${origin}/rehber/${entry.slug}/` })) });
  if (guide) graph.push({ "@type": "BlogPosting", headline: guide.title, description: guide.description, mainEntityOfPage: `${origin}${path}`, inLanguage: "tr", publisher: { "@id": `${origin}/#publisher` } });
  if (path === "/sss/") graph.push({ "@type": "FAQPage", mainEntity: publicQuestions.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
  return `<script type="application/ld+json">${JSON.stringify(publisher).replace(/</g, "\\u003c")}</script><script type="application/ld+json">${json}</script>`;
}

function socialImage(): string {
  return `<meta property="og:image" content="${publicOrigin()}/icon-512.png"><meta property="og:image:alt" content="Yevmiyelerim uygulama simgesi">`;
}

function pageHtml(title: string, description: string, path: string, content: string): string {
  const origin = publicOrigin();
  return `<!doctype html><html lang="tr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapePublicHtml(title)} | Yevmiyelerim</title><meta name="description" content="${escapePublicHtml(description)}"><link rel="canonical" href="${origin}${path}"><meta property="og:title" content="${escapePublicHtml(title)}"><meta property="og:description" content="${escapePublicHtml(description)}"><meta property="og:url" content="${origin}${path}">${socialImage()}${structuredData(path)}<link rel="stylesheet" href="/public-site.css"></head><body>${content}</body></html>`;
}

function publicPages() {
  return [
    { path: "/rehber/", title: "Kullanım rehberleri", description: "Yevmiye, cari ve kasa takibi için pratik kullanım rehberleri.", content: renderGuideIndex() },
    { path: "/blog/", title: "Saha işi ve ücret takibi yazıları", description: "Yevmiye, cari hesap ve gider takibi hakkında uygulamalı yazılar.", content: renderPublicBlog() },
    { path: "/sss/", title: "Sık sorulan sorular", description: "Yevmiyelerim kullanımı ve hesap güvenliği hakkında yanıtlar.", content: renderPublicFaq() },
    { path: "/hakkimizda/", title: "Yevmiyelerim hakkında", description: "Yevmiyelerim uygulamasının amacı ve kullanım başlangıcı.", content: renderPublicAbout() },
    ...publicGuides.map((guide) => ({ path: `/rehber/${guide.slug}/`, title: guide.title, description: guide.description, content: renderGuide(guide) })),
  ];
}

export function publicSitePlugin(): Plugin {
  return {
    name: "public-site-content",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = new URL(req.url || "/", "http://localhost").pathname;
        const page = publicPages().find((entry) => entry.path === path || entry.path.slice(0, -1) === path);
        if (!page || req.method !== "GET") return next();
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(pageHtml(page.title, page.description, page.path, page.content));
      });
    },
    generateBundle() {
      const pages = publicPages();
      for (const page of pages) this.emitFile({ type: "asset", fileName: `${page.path.slice(1)}index.html`, source: pageHtml(page.title, page.description, page.path, page.content) });
      const origin = publicOrigin();
      const urls = ["/", ...pages.map((page) => page.path)];
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((path) => `<url><loc>${origin}${path}</loc></url>`).join("")}</urlset>` });
      this.emitFile({ type: "asset", fileName: "robots.txt", source: `User-agent: *\nAllow: /\nDisallow: /panel\nDisallow: /auth\nDisallow: /ayarlar\nDisallow: /__supabase/\nSitemap: ${origin}/sitemap.xml\n` });
    },
  };
}
