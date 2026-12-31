import { LEGAL_VERSION } from "@/lib/legal-documents";

const KEY = "saha-signup-legal-intent";
const VERIFIED = "saha-legal-verified-email:";
export function hasLocalLegalAcceptance(email: string) {
  try { return localStorage.getItem(VERIFIED + email.toLowerCase()) === LEGAL_VERSION; } catch { return false; }
}
export function rememberLegalAcceptance(email: string) {
  try { if (email) localStorage.setItem(VERIFIED + email.toLowerCase(), LEGAL_VERSION); } catch { /* Optional device cache. */ }
}
export function saveSignupConsent(target: string) {
  try { localStorage.setItem(KEY, JSON.stringify({ target: target.toLowerCase(), version: LEGAL_VERSION, at: Date.now() })); } catch { /* Storage may be unavailable. */ }
}
export function hasSignupConsent(email: string, provider?: string) {
  try {
    const intent = JSON.parse(localStorage.getItem(KEY) ?? "null") as { target?: string; version?: string; at?: number } | null;
    return Boolean(intent?.version === LEGAL_VERSION && typeof intent.at === "number" &&
      Date.now() >= intent.at && Date.now() - intent.at < 86_400_000 &&
      (intent.target === email.toLowerCase() || (provider && intent.target === `oauth:${provider}`)));
  } catch { return false; }
}
export function clearSignupConsent() { try { localStorage.removeItem(KEY); } catch { /* Optional storage. */ } }
