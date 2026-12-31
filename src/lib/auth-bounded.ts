import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";

type Settled<T> = { settled: true; value: T } | { settled: false };

function settleWithin<T>(promise: Promise<T>, timeoutMs: number): Promise<Settled<T>> {
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      resolve({ settled: false });
    }, timeoutMs);
    promise.then(
      (value) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({ settled: true, value });
      },
      () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({ settled: false });
      },
    );
  });
}

let verifiedSession: { token: string; user: User; until: number } | undefined;

export async function getAuthenticatedUserWithin(timeoutMs = 2_500) {
  const session = await settleWithin(supabase.auth.getSession(), Math.min(timeoutMs, 1_500));
  if (!session.settled) {
    // A second getSession can wait on the same refresh lock during startup.
    // Navigation may use the existing local session; server access still requires JWT/RLS.
    return getStoredSessionUser();
  }
  const sessionUser = session.value.data.session?.user ?? null;
  if (!sessionUser) {
    verifiedSession = undefined;
    return null;
  }
  const token = session.value.data.session?.access_token;
  const expiresAt = session.value.data.session?.expires_at;
  // A valid local session is sufficient for navigation. APIs still verify the JWT
  // and enforce RLS; avoid a second Auth network round trip on every fresh login.
  if (token && expiresAt && expiresAt * 1000 > Date.now() + 30_000) return sessionUser;
  if (token && verifiedSession?.token === token && verifiedSession.user.id === sessionUser.id &&
      Date.now() < verifiedSession.until) return verifiedSession.user;
  verifiedSession = undefined;
  if (typeof navigator !== "undefined" && !navigator.onLine) return sessionUser;

  // Supabase's local session lets the router open while a slow Auth API is
  // recovering. Protected reads/writes still require the server-verified JWT
  // and database RLS, so this is a navigation fallback rather than authority.
  const verified = await settleWithin(supabase.auth.getUser(), timeoutMs);
  if (!verified.settled) return sessionUser;
  if (verified.value.error) return null;
  const user = verified.value.data.user;
  if (token && user?.id === sessionUser.id) {
    const expiresAt = session.value.data.session?.expires_at;
    verifiedSession = { token, user, until: Math.min(Date.now() + 300_000, expiresAt ? expiresAt * 1000 : Date.now() + 30_000) };
  }
  return user ?? null;
}

function getStoredSessionUser(): User | null {
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key?.startsWith("sb-") || !key.endsWith("-auth-token")) continue;
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      if (!value || typeof value !== "object" || !("user" in value)) continue;
      const user = (value as { user?: unknown }).user;
      if (user && typeof user === "object" && "id" in user && typeof (user as { id?: unknown }).id === "string") return user as User;
    }
  } catch { /* Storage is optional; a missing cached session is unauthenticated. */ }
  return null;
}
