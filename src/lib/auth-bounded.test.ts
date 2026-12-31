import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ getSession: vi.fn(), getUser: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));

import { getAuthenticatedUserWithin } from "./auth-bounded";

describe("getAuthenticatedUserWithin", () => {
  it("reuses verification only within the same session", async () => {
    const user = { id: "member" };
    auth.getSession.mockResolvedValue({ data: { session: { user, access_token: "session-a" } } });
    auth.getUser.mockResolvedValue({ data: { user }, error: null });
    await getAuthenticatedUserWithin();
    await getAuthenticatedUserWithin();
    expect(auth.getUser).toHaveBeenCalledTimes(1);
    auth.getSession.mockResolvedValue({ data: { session: { user, access_token: "session-b" } } });
    auth.getUser.mockResolvedValue({ data: { user: null }, error: new Error("revoked") });
    await expect(getAuthenticatedUserWithin()).resolves.toBeNull();
    expect(auth.getUser).toHaveBeenCalledTimes(2);
  });

  beforeEach(() => {
    auth.getSession.mockReset();
    auth.getUser.mockReset();
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
  });

  it("Auth sunucusu gecikince kayıtlı oturumla rotayı açar", async () => {
    const user = { id: "user-1", email: "user@example.com" };
    auth.getSession.mockResolvedValue({ data: { session: { user } } });
    auth.getUser.mockReturnValue(new Promise(() => undefined));

    await expect(getAuthenticatedUserWithin(10)).resolves.toEqual(user);
  });

  it("oturum yoksa yetkisiz kalır", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });

    await expect(getAuthenticatedUserWithin(10)).resolves.toBeNull();
    expect(auth.getUser).not.toHaveBeenCalled();
  });

  it("getSession zaman aşımında 4 saniye daha bekler ve yerel kullanıcıyı kullanır", async () => {
    vi.useFakeTimers();
    const user = { id: "offline-user", email: "offline@example.com" };
    localStorage.setItem("sb-project-auth-token", JSON.stringify({ user }));
    auth.getSession.mockReturnValue(new Promise(() => undefined));
    const pending = getAuthenticatedUserWithin(10);
    await vi.advanceTimersByTimeAsync(10);
    await vi.advanceTimersByTimeAsync(4_000);
    await expect(pending).resolves.toMatchObject(user);
    vi.useRealTimers();
  });
});
