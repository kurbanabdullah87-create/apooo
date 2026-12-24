import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "user" } } } }) } } }));
vi.mock("idb-keyval", () => ({
  get: async (key: string) => key === "cache:user:jobs" ? { __sahaVault: 1, rows: ["old"] } : undefined,
  set: async () => {}, del: async () => {}, setMany: async () => {},
}));
vi.mock("@/lib/security/cryptoVault", () => ({
  decryptUserCache: async (_user: string, value: { rows: string[] } | undefined) => value?.rows,
  encryptUserCache: async () => ({}),
}));
vi.mock("@/lib/security/wafGuard", () => ({ sanitizePayload: (value: unknown) => value }));

import { cachedRead, getCacheRefreshCount } from "./offline";

describe("cached reads", () => {
  it("returns cached rows before the background refresh and updates the status", async () => {
    let finish!: (rows: string[]) => void;
    const fresh = new Promise<string[]>((resolve) => { finish = resolve; });
    const onRefresh = vi.fn();
    expect(await cachedRead("jobs", () => fresh, onRefresh)).toEqual(["old"]);
    expect(getCacheRefreshCount()).toBe(1);
    finish(["new"]);
    await vi.waitFor(() => expect(getCacheRefreshCount()).toBe(0));
    expect(onRefresh).toHaveBeenCalledWith(["new"], ["old"]);
  });
});
