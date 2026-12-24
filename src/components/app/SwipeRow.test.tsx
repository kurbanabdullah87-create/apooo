import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SwipeRow } from "./SwipeRow";

vi.mock("@/lib/haptic", () => ({ haptic: { medium: vi.fn() } }));
it("completes on a right swipe and resets a canceled gesture", () => {
  const complete = vi.fn();
  render(<SwipeRow onComplete={complete}>İş kartı</SwipeRow>);
  const card = screen.getByText("İş kartı");
  fireEvent.touchStart(card, { touches: [{ clientX: 20, clientY: 30 }] });
  fireEvent.touchMove(card, { touches: [{ clientX: 140, clientY: 32 }] });
  fireEvent.touchCancel(card);
  expect(complete).not.toHaveBeenCalled();
  fireEvent.touchStart(card, { touches: [{ clientX: 20, clientY: 30 }] });
  fireEvent.touchMove(card, { touches: [{ clientX: 140, clientY: 32 }] });
  fireEvent.touchEnd(card);
  expect(complete).toHaveBeenCalledOnce();
});
