import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FormDrawer } from "./FormDrawer";

vi.mock("@/lib/language", () => ({ useLanguage: () => ({ t: (value: string) => value }) }));

function Harness() {
  const [open, setOpen] = useState(false);
  const submit = vi.fn();
  return <>
    <FormDrawer open={open} onOpenChange={setOpen} title="Test form" onSubmit={submit} trigger={<button type="button">Open form</button>}>
      <label htmlFor="customer-name">Customer</label><input id="customer-name" />
    </FormDrawer>
    <output>{open ? "open" : "closed"}</output>
  </>;
}

describe("FormDrawer native dialog", () => {
  let showModal: ReturnType<typeof vi.fn>;
  let close: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    showModal = vi.fn(function (this: HTMLDialogElement) { this.setAttribute("open", ""); });
    close = vi.fn(function (this: HTMLDialogElement) { this.removeAttribute("open"); });
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: showModal });
    Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value: close });
  });

  it("opens, accepts input, and closes with Escape without Radix portal", async () => {
    render(<Harness />);
    const dialog = screen.getByRole("dialog", { hidden: true });
    expect(dialog).not.toBeVisible();
    expect(dialog).toHaveClass("hidden");
    fireEvent.click(screen.getByRole("button", { name: "Open form" }));
    expect(screen.getByRole("dialog", { name: "Test form" })).toBeVisible();
    await waitFor(() => expect(showModal).toHaveBeenCalledOnce());
    fireEvent.change(screen.getByLabelText("Customer"), { target: { value: "Test" } });
    expect(screen.getByLabelText("Customer")).toHaveValue("Test");
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    await waitFor(() => expect(screen.getByText("closed")).toBeInTheDocument());
    expect(close).toHaveBeenCalledOnce();
  });
});
