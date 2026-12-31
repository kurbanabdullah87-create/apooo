const messages: Record<string, string> = {
  model_unavailable: "Seçili Gemini modeli kullanılamıyor. Yönetici model ayarını kontrol etsin.",
  provider_key_rejected: "Google API anahtarını reddetti. Yönetici anahtarın erişim izinlerini kontrol etsin.",
  provider_rate_limited: "Google Gemini kotası doldu veya istek sınırına ulaşıldı. Biraz sonra yeniden deneyin.",
  provider_request_rejected: "Gemini isteği kabul etmedi. Yönetici model yapılandırmasını kontrol etsin.",
  provider_unavailable: "Gemini şu anda yanıt vermiyor. Biraz sonra yeniden deneyin.",
  empty_response: "Gemini boş yanıt verdi. Yeniden deneyin.",
  ai_not_configured: "Gemini henüz yönetici tarafından yapılandırılmadı.",
  consent_required: "Gemini aktarım izniniz etkin değil.",
  daily_limit: "Bugünlük yapay zekâ kullanım sınırına ulaştınız.",
  rate_limited: "Çok sık istek gönderildi. Biraz sonra yeniden deneyin.",
  configuration_unavailable: "Sunucu yapılandırmayı kaydedemedi. Yönetici Vault ayarını kontrol etsin.",
};

export function geminiMessage(code: string): string {
  return messages[code] ?? "Gemini bağlantısı kurulamadı. Biraz sonra yeniden deneyin veya yöneticiye başvurun.";
}

export async function geminiErrorCode(error: unknown): Promise<string> {
  const context = error && typeof error === "object" && "context" in error ? error.context : null;
  if (context instanceof Response) {
    try {
      const body = await context.clone().json() as { error?: unknown };
      if (typeof body.error === "string") return body.error;
    } catch { /* Preserve the generic error. */ }
  }
  return "provider_unavailable";
}
