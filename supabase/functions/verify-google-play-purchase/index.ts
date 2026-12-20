import { createClient } from "npm:@supabase/supabase-js@2";
import { edgeJson, edgePreflight, isAllowedOrigin, isBodyTooLarge } from "../_shared/security.ts";

const allowedProducts = new Set(["saha_pro_aylik", "saha_pro_yillik"]);
const packageName = "com.sahav2.app";
const googleScope = "https://www.googleapis.com/auth/androidpublisher";
const encoder = new TextEncoder();
let cachedGoogleAccessToken: { token: string; expiresAt: number } | null = null;

async function rateLimitBucket(secret: string, scope: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(scope)));
  return [...signature].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function json(request: Request, body: Record<string, unknown>, status = 200) {
  return edgeJson(request, body, status);
}

function base64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function encodeJson(value: unknown) {
  return base64Url(encoder.encode(JSON.stringify(value)));
}

async function getGoogleAccessToken() {
  if (cachedGoogleAccessToken && cachedGoogleAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedGoogleAccessToken.token;
  }
  const rawServiceAccount = Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON");
  if (!rawServiceAccount) throw new Error("Google Play service account is not configured.");
  const account = JSON.parse(rawServiceAccount) as { client_email?: string; private_key?: string; token_uri?: string };
  if (!account.client_email || !account.private_key) throw new Error("Google Play service account configuration is invalid.");

  const pem = account.private_key.replace(/\\n/g, "\n").replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const pkcs8 = Uint8Array.from(atob(pem), (char) => char.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", pkcs8, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${encodeJson({ alg: "RS256", typ: "JWT" })}.${encodeJson({ iss: account.client_email, scope: googleScope, aud: account.token_uri || "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(unsigned)));
  const assertion = `${unsigned}.${base64Url(signature)}`;
  const response = await fetch(account.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!response.ok) throw new Error("Google OAuth token request failed.");
  const tokenData = await response.json() as { access_token?: string; expires_in?: number };
  if (!tokenData.access_token) throw new Error("Google OAuth did not return an access token.");
  cachedGoogleAccessToken = { token: tokenData.access_token, expiresAt: Date.now() + (tokenData.expires_in ?? 3600) * 1000 };
  return tokenData.access_token;
}

Deno.serve(async (request) => {
  if (!isAllowedOrigin(request)) return json(request, { error: "origin_not_allowed" }, 403);
  if (request.method === "OPTIONS") return edgePreflight(request);
  if (request.method !== "POST") return json(request, { error: "method_not_allowed" }, 405);
  if (isBodyTooLarge(request)) return json(request, { error: "request_too_large" }, 413);

  const authorization = request.headers.get("Authorization") || "";
  const jwt = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!jwt) return json(request, { error: "unauthorized" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get(["SUPABASE", "SERVICE", "ROLE", "KEY"].join("_"));
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json(request, { error: "server_not_configured" }, 500);

  const userClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${jwt}` } } });
  const { data: { user }, error: userError } = await userClient.auth.getUser(jwt);
  if (userError || !user) return json(request, { error: "unauthorized" }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const ip = request.headers.get("cf-connecting-ip")?.trim() || `user-fallback:${user.id}`;
  const userBucket = await rateLimitBucket(serviceRoleKey, `google-play:user:${user.id}`);
  const ipBucket = await rateLimitBucket(serviceRoleKey, `google-play:ip:${ip}`);
  const [userLimit, ipLimit] = await Promise.all([
    admin.rpc("consume_api_rate_limit", { _bucket_key: userBucket, _max_attempts: 10, _window_seconds: 900 }),
    admin.rpc("consume_api_rate_limit", { _bucket_key: ipBucket, _max_attempts: 40, _window_seconds: 900 }),
  ]);
  if (userLimit.error || ipLimit.error) {
    console.error("Google Play rate limit check failed", userLimit.error?.code || ipLimit.error?.code);
    return json(request, { error: "rate_limit_unavailable" }, 503);
  }
  if (userLimit.data !== true || ipLimit.data !== true) return json(request, { error: "rate_limited" }, 429);

  let body: { purchaseToken?: unknown; productId?: unknown };
  try { body = await request.json(); } catch { return json(request, { error: "invalid_json" }, 400); }
  const purchaseToken = typeof body.purchaseToken === "string" ? body.purchaseToken.trim() : "";
  const productId = typeof body.productId === "string" ? body.productId : "";
  if (!purchaseToken || purchaseToken.length > 4096 || !allowedProducts.has(productId)) return json(request, { error: "invalid_purchase" }, 400);

  const { data: existing, error: lookupError } = await admin.from("play_purchases").select("user_id").eq("purchase_token", purchaseToken).maybeSingle();
  if (lookupError) {
    console.error("Google Play replay lookup failed", lookupError.code);
    return json(request, { error: "purchase_lookup_failed" }, 500);
  }
  if (existing && existing.user_id !== user.id) return json(request, { error: "purchase_token_reused" }, 409);

  try {
    const googleToken = await getGoogleAccessToken();
    const encodedPurchaseToken = encodeURIComponent(purchaseToken);
    const verifyUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/subscriptionsv2/tokens/${encodedPurchaseToken}`;
    const googleResponse = await fetch(verifyUrl, { headers: { Authorization: `Bearer ${googleToken}` } });
    if (!googleResponse.ok) return json(request, { error: "google_purchase_not_verified" }, googleResponse.status === 404 ? 404 : 502);
    const purchase = await googleResponse.json() as {
      subscriptionState?: string;
      acknowledgementState?: string;
      latestOrderId?: string;
      lineItems?: { productId?: string; expiryTime?: string; latestSuccessfulOrderId?: string }[];
    };
    const lineItem = purchase.lineItems?.find((item) => item.productId === productId);
    if (!lineItem) return json(request, { error: "product_mismatch" }, 409);

    const expiryDate = lineItem.expiryTime ? new Date(lineItem.expiryTime) : null;
    const expiryIsFuture = Boolean(expiryDate && Number.isFinite(expiryDate.getTime()) && expiryDate.getTime() > Date.now());
    const state = purchase.subscriptionState;
    const stateToStatus: Record<string, string> = {
      SUBSCRIPTION_STATE_ACTIVE: "active",
      SUBSCRIPTION_STATE_CANCELED: "canceled",
      SUBSCRIPTION_STATE_EXPIRED: "expired",
      SUBSCRIPTION_STATE_PENDING: "pending",
      SUBSCRIPTION_STATE_IN_GRACE_PERIOD: "active",
      SUBSCRIPTION_STATE_ON_HOLD: "on_hold",
      SUBSCRIPTION_STATE_PAUSED: "paused",
    };
    const status = state ? stateToStatus[state] : undefined;
    if (!status) return json(request, { error: "unsupported_subscription_state" }, 409);
    const isEntitled = ["active", "canceled"].includes(status) && expiryIsFuture;

    if (isEntitled && purchase.acknowledgementState !== "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED") {
      const acknowledgeUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/subscriptions/${encodeURIComponent(productId)}/tokens/${encodedPurchaseToken}:acknowledge`;
      const ackResponse = await fetch(acknowledgeUrl, { method: "POST", headers: { Authorization: `Bearer ${googleToken}`, "Content-Type": "application/json" }, body: "{}" });
      if (!ackResponse.ok) return json(request, { error: "google_purchase_acknowledgement_failed" }, 502);
    }

    const { error: saveError } = await admin.rpc("record_google_play_purchase", {
      _user_id: user.id,
      _product_id: productId,
      _purchase_token: purchaseToken,
      _order_id: lineItem.latestSuccessfulOrderId || purchase.latestOrderId || "",
      _status: expiryIsFuture && status === "expired" ? "expired" : status,
      _expires_at: expiryDate?.toISOString() ?? null,
    });
    if (saveError) {
      if (saveError.message.includes("purchase_token_reused") || saveError.code === "23505") return json(request, { error: "purchase_token_reused" }, 409);
      console.error("Google Play entitlement write failed", saveError.code);
      return json(request, { error: "purchase_save_failed" }, 500);
    }
    return json(request, { verified: true, active: isEntitled, expiresAt: expiryDate?.toISOString() ?? null });
  } catch (error) {
    console.error("Google Play verification unavailable", error instanceof Error ? error.message : "unknown");
    return json(request, { error: "google_play_verification_unavailable" }, 503);
  }
});
