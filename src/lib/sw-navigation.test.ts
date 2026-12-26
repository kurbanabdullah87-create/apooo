import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

function navigation(fetcher: typeof fetch) {
  const listeners: Record<string, (event: unknown) => void> = {};
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: { location: { origin: "https://example.test" }, navigator: { userAgent: "test", onLine: false }, addEventListener: (name: string, fn: (event: unknown) => void) => { listeners[name] = fn; } },
    fetch: fetcher, URL, Response, Headers, AbortController, setTimeout, clearTimeout,
    caches: { open: async () => ({ match: async () => undefined }) },
  });
  let result: Promise<Response> | undefined;
  listeners.fetch?.({ request: { method: "GET", mode: "navigate", url: "https://example.test/" },
    respondWith: (value: Promise<Response>) => { result = value; } });
  return result!;
}

describe("service worker navigation", () => {
  it("retries failed navigation and returns an HTML fallback", async () => {
    const fetcher = vi.fn(async () => { throw new Error("network"); });
    const response = await navigation(fetcher as typeof fetch);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(response.status).toBe(503);
    expect(await response.text()).toContain("Tekrar dene");
  });
  it("returns a browser redirect for a redirected response", async () => {
    const response = new Response("ok");
    Object.defineProperties(response, { redirected: { value: true }, url: { value: "https://example.test/auth" } });
    const result = await navigation((async () => response) as typeof fetch);
    expect(result.status).toBe(302);
    expect(result.headers.get("location")).toBe("https://example.test/auth");
  });
});
