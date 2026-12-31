const defaultOrigins = ["https://workorapp.com", "https://sahav2full.vercel.app", "https://yevmiyelerim.yevmiye-android.workers.dev", "https://localhost", "capacitor://localhost"];

export function allowedOriginSet() {
  const configured = Deno.env.get("APP_ALLOWED_ORIGINS")?.split(",").map((value) => value.trim()).filter(Boolean) ?? [];
  return new Set([...defaultOrigins, ...configured]);
}

export function isAllowedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return Boolean(origin && allowedOriginSet().has(origin));
}

export function isBodyTooLarge(request: Request, maximumBytes = 64 * 1024) {
  const rawLength = request.headers.get("content-length");
  if (!rawLength || !/^\d+$/.test(rawLength)) return true;
  return Number(rawLength) > maximumBytes;
}

// Proxies may omit Content-Length. Enforce the limit while reading the stream.
export async function readBoundedJson(request: Request, maximumBytes = 64 * 1024):
  Promise<{ ok: true; value: unknown } | { ok: false; status: 400 | 413 }> {
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > maximumBytes)) return { ok: false, status: 413 };
  const reader = request.body?.getReader();
  if (!reader) return { ok: false, status: 400 };
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximumBytes) { await reader.cancel(); return { ok: false, status: 413 }; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return { ok: true, value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown };
  } catch { return { ok: false, status: 400 }; }
}

export function edgeHeaders(request: Request) {
  const origin = request.headers.get("origin");
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin",
  });
  if (origin && allowedOriginSet().has(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

export function edgeJson(request: Request, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: edgeHeaders(request) });
}

export function edgePreflight(request: Request) {
  return new Response(null, { status: 204, headers: edgeHeaders(request) });
}
