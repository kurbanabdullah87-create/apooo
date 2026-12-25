import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, string>());
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => ({
    getItem: async ({ key }: { key: string }) => ({ value: store.get(key) ?? null }),
    setItem: async ({ key, value }: { key: string; value: string }) => { store.set(key, value); },
    removeItem: async ({ key }: { key: string }) => { store.delete(key); },
  }),
}));
import { rememberedAuthStorage, setRememberMe } from "./rememberedAuthStorage";

describe("native auth storage", () => {
  beforeEach(() => { store.clear(); localStorage.clear(); sessionStorage.clear(); });
  it("migrates a legacy session without removing it before secure storage succeeds", async () => {
    const key = "sb-test-auth-token";
    localStorage.setItem(key, "legacy");
    expect(await rememberedAuthStorage()!.getItem(key)).toBe("legacy");
    expect(store.get(key)).toBe("legacy");
    expect(localStorage.getItem(key)).toBeNull();
  });
  it("moves a remembered session to session storage when remember is disabled", async () => {
    const storage = rememberedAuthStorage()!;
    const key = "sb-test-auth-token";
    await storage.setItem(key, "session");
    setRememberMe(false);
    expect(await storage.getItem(key)).toBe("session");
    expect(store.has(key)).toBe(false);
    expect(sessionStorage.getItem(key)).toBe("session");
    await storage.removeItem(key);
    expect(await storage.getItem(key)).toBeNull();
  });
});
