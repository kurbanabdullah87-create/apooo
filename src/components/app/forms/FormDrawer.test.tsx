import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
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

describe("FormDrawer", () => {
  it("opens without the browser modal API, accepts input, and closes with Escape", () => {
    render(<Harness />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open form" }));
    const dialog = screen.getByRole("dialog", { name: "Test form" });
    expect(screen.getByRole("dialog", { name: "Test form" })).toBeVisible();
    fireEvent.change(screen.getByLabelText("Customer"), { target: { value: "Test" } });
    expect(screen.getByLabelText("Customer")).toHaveValue("Test");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(confirm).toHaveBeenCalled();
    confirm.mockRestore();
    expect(screen.getByText("closed")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
