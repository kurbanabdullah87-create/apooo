import { afterEach, describe, expect, it } from "vitest";
import { clearAuthBounce, consumeAuthBounceStop, isAuthBounceStopped, recordAuthBounce } from "@/lib/auth-bounce";

describe("auth bounce guard", () => {
  afterEach(() => { sessionStorage.clear(); });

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
});
