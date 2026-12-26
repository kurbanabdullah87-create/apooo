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

const verificationInterval = 10 * 60_000;
let lastVerified: { id: string; at: number } | undefined;
let verificationTimer: number | undefined;
let inFlight: { id: string; result: ReturnType<typeof supabase.auth.getUser> } | undefined;

let observingAuth = false;
function observeAuthEvents() {
  if (observingAuth || typeof window === "undefined") return;
  observingAuth = true;
  supabase.auth.onAuthStateChange((event) => {
    if (event !== "SIGNED_OUT") return;
    lastVerified = undefined;
    inFlight = undefined;
    if (verificationTimer !== undefined) window.clearTimeout(verificationTimer);
    verificationTimer = undefined;
  });
}

function verifyUser(id: string) {
  if (inFlight?.id === id) return inFlight.result;
  const ticket = { id, result: supabase.auth.getUser() };
  inFlight = ticket;
  const finish = () => { if (inFlight === ticket) inFlight = undefined; };
  void ticket.result.then(finish, finish);
  return ticket.result;
}

function rememberVerification(id: string) {
  lastVerified = { id, at: Date.now() };
  if (typeof window === "undefined") return;
  if (verificationTimer !== undefined) window.clearTimeout(verificationTimer);
  verificationTimer = window.setTimeout(() => {
    verificationTimer = undefined;
    void revalidateUser(id).catch(() => {});
  }, verificationInterval);
}

async function revalidateUser(id: string) {
  if (!navigator.onLine || document.visibilityState === "hidden") return;
  const session = await settleWithin(supabase.auth.getSession(), 1_500);
  if (!session.settled || session.value.data.session?.user.id !== id) return;
  const token = session.value.data.session.access_token;
  const checked = await settleWithin(verifyUser(id), 2_500);
  if (!checked.settled) return;
  const current = await settleWithin(supabase.auth.getSession(), 1_500);
  if (!current.settled || current.value.data.session?.access_token !== token) return;
  const { error, data } = checked.value;
  if (!error && data.user?.id === id) { rememberVerification(id); return; }
  if (error && (!error.status || error.status === 408 || error.status === 429 || error.status >= 500)) return;
  await supabase.auth.signOut({ scope: "local" });
}

export async function getAuthenticatedUserWithin(timeoutMs = 2_500) {
  observeAuthEvents();
  const session = await settleWithin(supabase.auth.getSession(), Math.min(timeoutMs, 1_500));
  if (!session.settled) {
    const retried = await settleWithin(supabase.auth.getSession(), 4_000);
    if (retried.settled) {
      const retryUser = retried.value.data.session?.user ?? null;
      if (retryUser) return retryUser;
      return getStoredSessionUser();
    }
    return getStoredSessionUser();
  }
  const sessionUser = session.value.data.session?.user ?? null;
  if (!sessionUser) return null;
  if (lastVerified?.id === sessionUser.id && Date.now() - lastVerified.at < verificationInterval) return sessionUser;
  if (typeof navigator !== "undefined" && !navigator.onLine) return sessionUser;

  // Supabase's local session lets the router open while a slow Auth API is
  // recovering. Protected reads/writes still require the server-verified JWT
  // and database RLS, so this is a navigation fallback rather than authority.
  const verified = await settleWithin(verifyUser(sessionUser.id), timeoutMs);
  if (!verified.settled) return sessionUser;
  if (verified.value.error) {
    const status = verified.value.error.status;
    if (!status || status === 408 || status === 429 || status >= 500) return sessionUser;
    return null;
  }
  const user = verified.value.data.user;
  if (user?.id === sessionUser.id) rememberVerification(user.id);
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
