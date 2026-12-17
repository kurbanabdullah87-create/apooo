import { afterEach, describe, expect, it, vi } from "vitest";
import { getMotion, setMotion } from "@/lib/motion";

describe("motion preferences", () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-motion");
    document.documentElement.removeAttribute("data-motion-heavy");
    document.documentElement.classList.remove("no-animations", "subtle-animations");
    vi.restoreAllMocks();
  });

  it.each([
    ["full", false, false],
    ["subtle", false, true],
    ["off", true, false],
  ] as const)("applies %s mode to root and storage", (mode, noMotion, subtle) => {
    setMotion(mode);
    expect(document.documentElement.dataset.motion).toBe(mode);
    expect(document.documentElement.classList.contains("no-animations")).toBe(noMotion);
    expect(document.documentElement.classList.contains("subtle-animations")).toBe(subtle);
    expect(localStorage.getItem("app_animations")).toBe(mode);
    expect(getMotion()).toBe(mode);
  });

  it("notifies listeners when the mode changes", () => {
    const listener = vi.fn();
    window.addEventListener("motion-change", listener);
    setMotion("subtle");
    expect(listener).toHaveBeenCalledOnce();
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toBe("subtle");
    window.removeEventListener("motion-change", listener);
  });
});
