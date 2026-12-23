const BOUNCE_KEY = "saha:auth-bounce";
const STOP_KEY = "saha:auth-bounce-stopped";
const WINDOW_MS = 10_000;
const MAX_BOUNCES = 3;

export function isAuthBounceStopped(): boolean {
  try { return sessionStorage.getItem(STOP_KEY) === "1"; } catch { return false; }
}

export function consumeAuthBounceStop(): boolean {
  return isAuthBounceStopped();
}

export function recordAuthBounce(): boolean {
  try {
    if (isAuthBounceStopped()) return false;
    const now = Date.now();
    let state: { startedAt: number; count: number } = { startedAt: now, count: 0 };
    try {
      const stored = JSON.parse(sessionStorage.getItem(BOUNCE_KEY) ?? "null") as Partial<typeof state> | null;
      const elapsed = stored?.startedAt === undefined ? Number.POSITIVE_INFINITY : now - stored.startedAt;
      if (stored && typeof stored.startedAt === "number" && typeof stored.count === "number" && elapsed >= 0 && elapsed <= WINDOW_MS) state = stored as typeof state;
    } catch { /* Start a fresh bounce window. */ }
    state.count += 1;
    if (state.count > MAX_BOUNCES) {
      sessionStorage.removeItem(BOUNCE_KEY);
      sessionStorage.setItem(STOP_KEY, "1");
      return false;
    }
    sessionStorage.setItem(BOUNCE_KEY, JSON.stringify(state));
    return true;
  } catch { return true; }
}

export function stopAuthBounce(): void {
  try { sessionStorage.removeItem(BOUNCE_KEY); sessionStorage.setItem(STOP_KEY, "1"); } catch { /* Session storage may be unavailable. */ }
}

export function clearAuthBounce(): void {
  try { sessionStorage.removeItem(BOUNCE_KEY); sessionStorage.removeItem(STOP_KEY); } catch { /* Session storage may be unavailable. */ }
}
