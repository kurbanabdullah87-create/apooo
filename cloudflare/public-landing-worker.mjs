import pages from "./public-landing-pages.generated.mjs";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (["GET", "HEAD"].includes(request.method)) {
      if (pages[url.pathname]) {
        return new Response(request.method === "HEAD" ? null : pages[url.pathname], { headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
        } });
      }
      if (!url.pathname.endsWith("/") && pages[`${url.pathname}/`]) {
        url.pathname += "/";
        return Response.redirect(url, 301);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
