import { handlePublicRates } from "./public-rates.mjs";
import { isPrivatePageUrl } from "./seo-paths.mjs";

const API_PATH = /^\/(auth|rest|storage|functions)\/v1(?:\/|$)/;
const FORWARDED_HEADERS = [
  "accept", "accept-profile", "apikey", "authorization", "content-type",
  "content-profile", "prefer", "range", "range-unit", "if-match", "if-none-match",
  "x-client-info", "x-upsert", "x-metadata", "content-disposition", "cache-control", "x-retry-count",
];

export function gatewayTarget(requestUrl, origin) {
  const upstream = new URL(origin);
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(upstream.origin) ||
      upstream.pathname !== "/" || upstream.search || upstream.hash) {
    throw new Error("Invalid Supabase origin");
  }
  const incoming = new URL(requestUrl);
  if (!incoming.pathname.startsWith("/__supabase/")) return null;
  const path = incoming.pathname.slice("/__supabase".length);
  if (!API_PATH.test(path)) return null;
  upstream.pathname = path;
  upstream.search = incoming.search;
  return upstream;
}

export async function handleGateway(request, env, send = fetch) {
  const url = new URL(request.url);
  if (request.headers.has("upgrade")) return new Response("Unsupported upgrade", { status: 400 });
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return new Response("Forbidden", { status: 403 });
  let target;
  try { target = gatewayTarget(request.url, env.SUPABASE_ORIGIN); }
  catch { return new Response("Gateway unavailable", { status: 503 }); }
  if (!target) return new Response("Not found", { status: 404 });
  if (!["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"].includes(request.method))
    return new Response("Method not allowed", { status: 405 });
  const sensitiveAuth = /^\/auth\/v1\/(?:token|signup|recover|otp|verify|resend)(?:\/|$)/.test(target.pathname);
  if (sensitiveAuth && env.AUTH_RATE_LIMITER) {
    try {
      const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
      const { success } = await env.AUTH_RATE_LIMITER.limit({ key: `${ip}:${target.pathname}` });
      if (!success) return new Response("Too many requests", { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
    } catch {
      return new Response("Authentication temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }
  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  if (origin) headers.set("origin", origin);
  try {
    const forwarded = new Request(target, request);
    const response = await send(new Request(forwarded, { headers, redirect: "manual" }));
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      return new Response("Unexpected upstream redirect", { status: 502 });
    }
    const result = new Response(response.body, response);
    for (const name of [...result.headers.keys()]) {
      if (name.startsWith("access-control-") ||
          ["set-cookie", "clear-site-data", "refresh", "link", "service-worker-allowed"].includes(name)) {
        result.headers.delete(name);
      }
    }
    result.headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; sandbox");
    result.headers.set("X-Content-Type-Options", "nosniff");
    result.headers.set("Cache-Control", "private, no-store");
    return result;
  } catch {
    return new Response("Upstream unavailable", { status: 502 });
  }
}

export async function handleAsset(request, assets) {
  const path = new URL(request.url).pathname;
  try {
    const response = await assets.fetch(request);
    const type = response.headers.get("content-type") ?? "";
    // SPA fallback must never masquerade as a missing JavaScript or CSS file.
    if ((path.startsWith("/assets/") || path === "/sitemap.xml" || path === "/robots.txt") && (/text\/html/i.test(type) || (!response.ok && response.status !== 304))) {
      return new Response("Asset not found", { status: 404, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    }
    if (/text\/html/i.test(type)) {
      let body = response.body;
      const headers = new Headers(response.headers);
      if (path !== "/" && response.status === 200 && request.method !== "HEAD") {
        const html = await response.text();
        body = html.replace(/<!--public-home-start-->[\s\S]*?<!--public-home-end-->/, "");
        headers.delete("Content-Length");
        headers.delete("Content-Encoding");
        headers.delete("ETag");
      }
      const result = new Response(body, { status: response.status, statusText: response.statusText, headers });
      result.headers.set("Cache-Control", path === "/" ? "public, max-age=0, s-maxage=300, stale-while-revalidate=60" : "no-store");
      return result;
    }
    const result = new Response(response.body, response);
    if (path.startsWith("/assets/") && response.ok) result.headers.set("Cache-Control", "public, max-age=31536000, immutable");
    if (path === "/sitemap.xml") result.headers.set("Content-Type", "application/xml; charset=utf-8");
    if (path === "/robots.txt") result.headers.set("Content-Type", "text/plain; charset=utf-8");
    return result;
  } catch {
    return new Response("Connection unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === "www.workorapp.com") {
      url.hostname = "workorapp.com";
      url.protocol = "https:";
      return new Response(null, { status: 301, headers: { Location: url.toString() } });
    }
    if (url.protocol === "http:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      url.protocol = "https:";
      return new Response(null, { status: 308, headers: { Location: url.toString(), "Cache-Control": "no-store" } });
    }
    const response = await routeRequest(request, env, ctx);
    const secured = new Response(response.body, response);
    if (isPrivatePageUrl(url)) {
      secured.headers.set("X-Robots-Tag", "noindex, nofollow");
      secured.headers.set("Cache-Control", "private, no-store");
    }
    secured.headers.set("Strict-Transport-Security", "max-age=31536000");
    secured.headers.set("X-Content-Type-Options", "nosniff");
    secured.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    return secured;
  },
};

function routeRequest(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (["/landing", "/landing/", "/landing/index.html"].includes(path) && ["GET", "HEAD"].includes(request.method)) return Response.redirect(new URL("/", request.url), 301);
    if (path === "/" && ["GET", "HEAD"].includes(request.method)) {
      return handleAsset(new Request(new URL("/landing/", request.url), request), env.ASSETS).then((response) => {
        const result = new Response(response.body, response);
        result.headers.set("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=60");
        return result;
      });
    }
    if (path === "/index.html" && ["GET", "HEAD"].includes(request.method)) return Response.redirect(new URL("/", request.url), 301);
    if (["/blog", "/blog/"].includes(path) && ["GET", "HEAD"].includes(request.method)) return Response.redirect(new URL("/rehber/", request.url), 301);
    if (["GET", "HEAD"].includes(request.method)) {
      const legacy = { "/gizlilik-politikasi": "/gizlilik", "/kullanim-kosullari": "/kullanim-sartlari", "/kosullar": "/kullanim-sartlari", "/hesap-silme": "/hesap-sil" };
      if (legacy[path]) return Response.redirect(new URL(legacy[path], request.url), 301);
      const publicPath = /^\/(?:blog|rehber|sss|hakkimizda|gizlilik|kullanim-sartlari|hesap-sil|iletisim|yevmiye-hesaplama|ozellikler|cirak-odeme-takibi|yevmiye-programi|cari-takip|avans-maas-takibi|puantaj-takibi|is-takip-programi|gider-takip-programi|kasa-takip-programi|stok-takip-programi|teklif-hazirlama-programi|is-maliyet-hesaplama)\/?$/.test(path)
        || /^\/rehber\/(?:yevmiye-takibi|cari-hesap-takibi|gider-ve-kasa|is-planlama|cirak-odeme-takibi|puantaj-tutma|esnaf-cari-hesap)\/?$/.test(path);
      const appPath = /^\/(?:auth(?:\/(?:callback|reset-password))?|panel|isler|cari(?:\/[^/]+)?|yevmiye|teklif|randevu|puantaj|stok|ekipman|giderler|kasa|banka|rapor|ayarlar|borc|doviz|yapay-zeka|odemelerim|metraj|sozlesme|saglik|rota|premium|plan|hava|gunluk|garanti|hesaplayici|tekrarlayan|tedarikci|alim)\/?$/.test(path);
      const filePath = /\/[^/]+\.[a-z0-9]+$/i.test(path) || path.startsWith("/assets/");
      if (path !== "/" && !publicPath && !appPath && !filePath && !path.startsWith("/__")) {
        return env.ASSETS.fetch(new Request(new URL("/404", request.url), request)).then((page) =>
          new Response(request.method === "HEAD" ? null : page.body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }));
      }
      if (/^\/(?:blog|rehber|sss|hakkimizda)\/.+/.test(path) && !publicPath) return new Response("Not found", { status: 404 });
    }
    if (path === "/hesap-sil" && new URL(request.url).searchParams.get("app") === "1" && ["GET", "HEAD"].includes(request.method)) {
      return handleAsset(new Request(new URL("/", request.url), request), env.ASSETS);
    }
    if (path === "/__rates") return handlePublicRates(request, env, ctx);
    if (/^\/(?:blog|news|insights|articles|resources|learn)$/.test(path) && ["GET", "HEAD"].includes(request.method)) {
      return Response.redirect(new URL("/blog/", request.url), 301);
    }
    if (/^\/(?:blog|rehber|sss|hakkimizda|gizlilik|kullanim-sartlari|hesap-sil|iletisim|yevmiye-hesaplama|ozellikler|cirak-odeme-takibi|yevmiye-programi|cari-takip|avans-maas-takibi|puantaj-takibi|is-takip-programi|gider-takip-programi|kasa-takip-programi|stok-takip-programi|teklif-hazirlama-programi|is-maliyet-hesaplama)(?:\/|$)/.test(path) && ["GET", "HEAD"].includes(request.method)) {
      return env.ASSETS.fetch(request).then((response) => {
        const result = new Response(response.body, response);
        result.headers.set("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=60");
        return result;
      });
    }
    if (!path.startsWith("/__supabase/")) {
      return handleAsset(request, env.ASSETS).then((response) => {
        if (path === "/" || path === "/index.html" || !/text\/html/i.test(response.headers.get("Content-Type") ?? "")) return response;
        const result = new Response(response.body, response);
        result.headers.set("X-Robots-Tag", "noindex, nofollow");
        return result;
      });
    }
    return handleGateway(request, env);
}
