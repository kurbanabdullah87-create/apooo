import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { LEGAL_VERSION } from "@/lib/legal-documents";

export const legalStatusSchema = z.object({
  terms: z.boolean(), privacy: z.boolean(), analytics: z.boolean(), gemini: z.boolean(),
});
export type LegalStatus = z.infer<typeof legalStatusSchema>;
export type OptionalPurpose = "analytics" | "gemini";
export async function getLegalStatus() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const { data, error } = await supabase.rpc("legal_consent_status").abortSignal(controller.signal);
    if (error) throw error;
    return legalStatusSchema.parse(data);
  } finally {
    clearTimeout(timeout);
  }
}
export async function recordLegalAcceptance() {
  const { data, error } = await supabase.rpc("record_legal_acceptance", {
    _terms_version: LEGAL_VERSION, _privacy_version: LEGAL_VERSION, _terms_accepted: true, _notice_read: true,
  });
  if (error) throw error;
  return legalStatusSchema.parse(data);
}
export async function recordLegalPreference(purpose: OptionalPurpose, enabled: boolean) {
  const { data, error } = await supabase.rpc("set_legal_preference", { _purpose: purpose, _enabled: enabled, _version: LEGAL_VERSION });
  if (error) throw error;
  return legalStatusSchema.parse(data);
}
export async function getLegalHistory() {
  const { data, error } = await supabase.rpc("legal_consent_history");
  if (error) throw error;
  return z.array(z.object({ document_key: z.string(), version: z.string(), action: z.string(), recorded_at: z.string(), sha256_hex: z.string() })).parse(data);
}
