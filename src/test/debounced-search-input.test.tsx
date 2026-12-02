import { fireEvent, render, screen, act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DebouncedSearchInput } from "@/components/ui/debounced-search-input";

describe("DebouncedSearchInput", () => {
  afterEach(() => vi.useRealTimers());

  it("30 hızlı karakterde alanı anında günceller ve aramayı tek kez geciktirir", () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(<DebouncedSearchInput aria-label="Ara" value="" onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox", { name: "Ara" }) as HTMLInputElement;
    const text = "012345678901234567890123456789";

    for (let index = 1; index <= text.length; index += 1) {
      fireEvent.change(input, { target: { value: text.slice(0, index) } });
      act(() => vi.advanceTimersByTime(33));
    }

    expect(input.value).toBe(text);
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(250));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(text);
  });

  it("dışarıdan temizlenince alanı eşitler ve unmount'ta zamanlayıcıyı temizler", () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    const { rerender, unmount } = render(
      <DebouncedSearchInput aria-label="Ara" value="ilk" onValueChange={onValueChange} />,
    );
    const input = screen.getByRole("textbox", { name: "Ara" }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "taslak" } });
    rerender(<DebouncedSearchInput aria-label="Ara" value="" onValueChange={onValueChange} />);
    expect(input.value).toBe("");
    act(() => vi.advanceTimersByTime(250));
    expect(onValueChange).not.toHaveBeenCalled();
    unmount();
  });
});
