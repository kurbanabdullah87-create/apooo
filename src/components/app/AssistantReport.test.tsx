import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AssistantReport } from "./AssistantReport";

const { insert } = vi.hoisted(() => ({ insert: vi.fn(async () => ({ error: null })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ insert }) } }));

it("sends only the chosen excerpt after explicit confirmation", async () => {
  const close = vi.fn();
  render(<AssistantReport text={"x".repeat(600)} scope="work" userId="user" onClose={close}/>);
  fireEvent.change(screen.getByLabelText("Bildirim nedeni"), { target: { value: "Zararlı" } });
  expect(insert).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Bildirimi gönder" }));
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(insert).toHaveBeenCalledWith({ user_id: "user", scope: "work", reason: "Zararlı", note: "", answer_excerpt: "x".repeat(500) });
});
