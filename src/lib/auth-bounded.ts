import { supabase } from "@/integrations/supabase/client";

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

export async function getAuthenticatedUserWithin(timeoutMs = 2_500) {
  const session = await settleWithin(supabase.auth.getSession(), Math.min(timeoutMs, 1_500));
  if (!session.settled) return null;
  const sessionUser = session.value.data.session?.user ?? null;
  if (!sessionUser) return null;
  if (typeof navigator !== "undefined" && !navigator.onLine) return sessionUser;

  // Supabase's local session lets the router open while a slow Auth API is
  // recovering. Protected reads/writes still require the server-verified JWT
  // and database RLS, so this is a navigation fallback rather than authority.
  const verified = await settleWithin(supabase.auth.getUser(), timeoutMs);
  if (!verified.settled) return sessionUser;
  if (verified.value.error) return null;
  return verified.value.data.user ?? null;
}
