import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://localhost", "http://localhost", "capacitor://localhost", "https://sahav2full.vercel.app"]);
const json = (request: Request, body: Record<string, unknown>, status = 200) => {
  const origin = request.headers.get("origin") ?? "";
  const allowed = allowedOrigins.has(origin);
  return new Response(JSON.stringify(body), { status: allowed ? status : 403, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": allowed ? origin : "null", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" } });
};
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const money = (value: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(value);
async function rateLimitKey(userId: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`payment-thanks:${userId}`));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return json(request, { ok: true });
  if (request.method !== "POST") return json(request, { error: "method_not_allowed" }, 405);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!token) return json(request, { error: "unauthorized" }, 401);
  if (!url || !anonKey || !serviceKey) return json(request, { error: "server_not_configured" }, 500);

  const userClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser(token);
  if (authError || !user) return json(request, { error: "unauthorized" }, 401);
  const resendKey = Deno.env.get("RESEND_API_KEY")?.trim();
  if (!resendKey) return json(request, { skipped: true, reason: "missing_api_key" });

  let body: { transactionId?: unknown };
  try { body = await request.json(); } catch { return json(request, { error: "invalid_json" }, 400); }
  const transactionId = typeof body.transactionId === "string" ? body.transactionId : "";
  if (!/^[0-9a-f-]{36}$/i.test(transactionId)) return json(request, { error: "invalid_transaction" }, 400);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const bucket = await rateLimitKey(user.id);
  const limited = await admin.rpc("consume_api_rate_limit", { _bucket_key: bucket, _max_attempts: 8, _window_seconds: 3600 });
  if (limited.error) return json(request, { error: "rate_limit_unavailable" }, 503);
  if (limited.data !== true) return json(request, { error: "rate_limited" }, 429);

  const { data: payment, error: paymentError } = await userClient.from("transactions").select("id,amount,customer_id,kind,occurred_on").eq("id", transactionId).maybeSingle();
  if (paymentError || !payment) return json(request, { error: "payment_not_found" }, 404);
  if (payment.kind !== "payment" || !Number.isFinite(Number(payment.amount)) || Number(payment.amount) <= 0) return json(request, { error: "not_a_payment" }, 400);
  const { data: customer, error: customerError } = await userClient.from("customers").select("id,name,email").eq("id", payment.customer_id).maybeSingle();
  if (customerError || !customer) return json(request, { error: "customer_not_found" }, 404);
  const email = typeof customer.email === "string" ? customer.email.trim() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(request, { skipped: true, reason: "customer_email_missing" });

  let balance = 0;
  for (let start = 0; ; start += 1000) {
    const { data: rows, error } = await userClient.from("transactions").select("amount,kind").eq("customer_id", customer.id).order("created_at", { ascending: true }).range(start, start + 999);
    if (error) return json(request, { error: "balance_unavailable" }, 503);
    for (const row of rows ?? []) balance += row.kind === "payment" ? -Number(row.amount) : Number(row.amount);
    if (!rows || rows.length < 1000) break;
  }

  const customerName = escapeHtml(String(customer.name ?? "Müşterimiz").slice(0, 160));
  const amount = money(Number(payment.amount));
  const remaining = money(Math.max(0, balance));
  const html = `<div style="margin:0;background:#081011;padding:32px 12px;font-family:Arial,sans-serif;color:#e8f1f1"><div style="max-width:560px;margin:auto;border:1px solid #203537;border-radius:20px;background:#101b1c;padding:28px"><p style="color:#20c9aa;font-weight:700;letter-spacing:2px">YEVMİYELERİM</p><h1 style="font-size:22px">Teşekkür ederiz, ${customerName}</h1><p style="line-height:1.7;color:#bfd0d0">${amount} tutarındaki ödemeniz kaydedildi. Bizi tercih ettiğiniz için teşekkür ederiz.</p><div style="margin-top:20px;padding:16px;border-radius:12px;background:#0a1314"><p>Ödeme: <strong>${amount}</strong></p><p>Kalan cari bakiye: <strong>${remaining}</strong></p><p style="color:#8da2a2;font-size:12px">İşlem tarihi: ${escapeHtml(String(payment.occurred_on))}</p></div><p style="margin-top:24px;color:#8da2a2;font-size:12px">Bu e-posta bilgilendirme amaçlıdır; resmi fatura veya makbuz yerine geçmez.</p></div></div>`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `yevmiye-payment-${payment.id}` },
    body: JSON.stringify({ from: Deno.env.get("MAIL_FROM_ADDRESS")?.trim() || "Yevmiyelerim <onboarding@resend.dev>", to: [email], subject: "Ödemeniz için teşekkür ederiz", html }),
  });
  if (!response.ok) {
    console.error("Payment thank-you email rejected", response.status);
    return json(request, { error: "email_provider_rejected" }, 502);
  }
  return json(request, { sent: true });
});
