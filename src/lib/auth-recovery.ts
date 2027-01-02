import { supabase } from "@/integrations/supabase/client";

const key = "yevmiye-password-recovery";
const lifetime = 15 * 60_000;
let verification: { link: string; promise: Promise<boolean> } | undefined;

function rememberRecovery(userId: string) {
  try { sessionStorage.setItem(key, JSON.stringify({ userId, until: Date.now() + lifetime })); } catch { /* storage may be unavailable */ }
}

export function clearRecovery() {
  try { sessionStorage.removeItem(key); } catch { /* storage may be unavailable */ }
}

export function hasRecoverySession(userId: string) {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null") as { userId?: string; until?: number } | null;
    return value?.userId === userId && (value.until ?? 0) > Date.now();
  } catch { return false; }
}

// Register before routing so the SDK's PKCE recovery event is not missed.
export function listenForRecovery() {
  return supabase.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session?.user) rememberRecovery(session.user.id);
    if (event === "SIGNED_OUT") clearRecovery();
  }).data.subscription;
}

export function verifyRecoveryLink(tokenHash: string | null, code: string | null): Promise<boolean> {
  const link = tokenHash ? `token:${tokenHash}` : code ? `code:${code}` : "";
  if (!link) return Promise.resolve(false);
  if (verification?.link === link) return verification.promise;
  const promise = (async () => {
    if (tokenHash) {
      const result = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
      if (result.error || !result.data.session?.user) return false;
      rememberRecovery(result.data.session.user.id);
    } else {
      const result = await supabase.auth.exchangeCodeForSession(code!);
      if (result.error || !("redirectType" in result.data) || result.data.redirectType !== "recovery" || !result.data.session?.user) return false;
      rememberRecovery(result.data.session.user.id);
    }
    return true;
  })();
  verification = { link, promise };
  void promise.finally(() => { if (verification?.promise === promise) verification = undefined; }).catch(() => undefined);
  return promise;
}
