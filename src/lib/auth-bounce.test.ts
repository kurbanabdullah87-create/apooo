import { afterEach, describe, expect, it, vi } from "vitest";
import { clearAuthBounce, consumeAuthBounceStop, isAuthBounceStopped, recordAuthBounce } from "@/lib/auth-bounce";

describe("auth bounce guard", () => {
  afterEach(() => { sessionStorage.clear(); vi.useRealTimers(); });

  it("stops after three redirects within one session window", () => {
    expect(recordAuthBounce()).toBe(true);
    expect(recordAuthBounce()).toBe(true);
    expect(recordAuthBounce()).toBe(true);
    expect(recordAuthBounce()).toBe(false);
    expect(consumeAuthBounceStop()).toBe(true);
    expect(isAuthBounceStopped()).toBe(true);
    clearAuthBounce();
    expect(isAuthBounceStopped()).toBe(false);
  });

  it("starts a fresh window if the device clock moved", () => {
    sessionStorage.setItem("saha:auth-bounce", JSON.stringify({ startedAt: Date.now() + 3_600_000, count: 3 }));
    expect(recordAuthBounce()).toBe(true);
    expect(isAuthBounceStopped()).toBe(false);
  });

  it("starts a fresh redirect window after ten seconds", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T00:00:00Z"));
    expect(recordAuthBounce()).toBe(true);
    vi.advanceTimersByTime(10_001);
    expect(recordAuthBounce()).toBe(true);
    expect(isAuthBounceStopped()).toBe(false);
  });
});
