import { afterEach, describe, expect, it } from "vitest";
import { shouldReloadAfterChunkFailure } from "@/lib/chunk-recovery";

describe("chunk load recovery", () => {
  afterEach(() => sessionStorage.clear());

  it("retries a chunk failure only once per session", () => {
    const error = new Error("Failed to fetch dynamically imported module");
    expect(shouldReloadAfterChunkFailure(error)).toBe(true);
    expect(shouldReloadAfterChunkFailure(error)).toBe(false);
  });

  it("does not reload for unrelated errors", () => {
    expect(shouldReloadAfterChunkFailure(new Error("network unavailable"))).toBe(false);
  });
});
