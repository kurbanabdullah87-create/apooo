import { it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { toast } from "sonner";
import { scheduleBreak, useWorkBreak } from "./breaks";
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { dismiss: vi.fn() }) }));
it("cancels and isolates scheduled breaks by account", () => {
  vi.useFakeTimers();
  try {
    const hook = renderHook(() => useWorkBreak("one"));
    act(() => {
      scheduleBreak("two", 2);
      scheduleBreak("one", 1);
      scheduleBreak("one", 0);
      vi.advanceTimersByTime(120000);
    });
    expect(toast).not.toHaveBeenCalled();
    act(() => {
      scheduleBreak("one", 1);
      vi.advanceTimersByTime(60000);
    });
    expect(toast).toHaveBeenCalledTimes(1);
    hook.unmount();
    scheduleBreak("two", 0);
  } finally {
    vi.useRealTimers();
  }
});
