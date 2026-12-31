export function geminiError(status: number): string {
  if (status === 404) return "model_unavailable";
  if (status === 401 || status === 403) return "provider_key_rejected";
  if (status === 429) return "provider_rate_limited";
  if (status === 400) return "provider_request_rejected";
  return "provider_unavailable";
}

export function geminiUrl(model: string): string | null {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(model)) return null;
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

export async function probeGemini(key: string, model: string, send: typeof fetch = fetch): Promise<string | null> {
  const url = geminiUrl(model);
  if (!url) return "model_unavailable";
  try {
    const response = await send(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Yalnız OK yaz." }] }], generationConfig: { maxOutputTokens: 256 } }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return geminiError(response.status);
    const result = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> };
    return result.candidates?.some((candidate) => candidate.content?.parts?.some((part) => !part.thought && typeof part.text === "string" && part.text.trim())) ? null : "empty_response";
  } catch { return "provider_unavailable"; }
}
