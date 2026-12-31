import { describe, expect, it, vi } from "vitest";
import { geminiError, geminiUrl, probeGemini } from "../../supabase/functions/gemini-assistant/provider";
import { geminiErrorCode, geminiMessage } from "./gemini-errors";

describe("Gemini bağlantısı", () => {
  it("model yollarını doğrular ve sağlayıcı hatalarını ayırır", () => {
    expect(geminiUrl("../other")).toBeNull();
    expect(geminiUrl("gemini-3.8-flash")).toContain("/gemini-3.8-flash:generateContent");
    expect([400, 403, 404, 429, 503].map(geminiError)).toEqual(["provider_request_rejected", "provider_key_rejected", "model_unavailable", "provider_rate_limited", "provider_unavailable"]);
  });
  it("gerçek yanıt biçimini doğrular ve sağlayıcı hatalarını işler", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ candidates: [{ content: { parts: [{ text: "OK" }] } }] }));
    expect(await probeGemini("test-key", "test-model", send)).toBeNull();
    expect(send).toHaveBeenCalledOnce();
    send.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect(await probeGemini("test-key", "test-model", send)).toBe("model_unavailable");
    send.mockResolvedValueOnce(Response.json({ candidates: [] }));
    expect(await probeGemini("test-key", "test-model", send)).toBe("empty_response");
    send.mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ thought: true, text: "internal" }] } }] }));
    expect(await probeGemini("test-key", "test-model", send)).toBe("empty_response");
    send.mockRejectedValueOnce(new Error("network"));
    expect(await probeGemini("test-key", "test-model", send)).toBe("provider_unavailable");
  });
  it("arayüzde yalnız güvenli hata açıklaması gösterir", async () => {
    const code = await geminiErrorCode({ context: Response.json({ error: "model_unavailable" }, { status: 502 }) });
    expect(geminiMessage(code)).toContain("modeli");
    expect(await geminiErrorCode(null)).toBe("provider_unavailable");
  });
});
