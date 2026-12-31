import { LEGAL_VERSION } from "@/lib/legal-documents";
import type { OptionalPurpose } from "@/lib/legal-consent";

const purposes = ["analytics", "gemini"] as const;
export const revocationPrefix = (userId: string) => `saha-legal-revoke:${userId}:${LEGAL_VERSION}:`;
export function readRevocations(userId: string): Set<OptionalPurpose> {
  try {
    return new Set(purposes.filter((purpose) => localStorage.getItem(revocationPrefix(userId) + purpose) === "pending"));
  } catch { return new Set(); }
}
export function storeRevocation(userId: string, purpose: OptionalPurpose, pending: boolean) {
  try {
    const key = revocationPrefix(userId) + purpose;
    if (pending) localStorage.setItem(key, "pending");
    else localStorage.removeItem(key);
  } catch { /* The current session still keeps the revocation in memory. */ }
}
export class RevocationPendingError extends Error {
  constructor() { super("İzin bu cihazda kapatıldı; sunucuya iletilmeyi bekliyor."); }
}
