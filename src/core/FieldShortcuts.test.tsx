import { it, expect, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { FormDrawer } from "@/components/app/forms/FormDrawer";
vi.mock("@/lib/language", () => ({
  useLanguage: () => ({ language: "tr", t: (key: string) => key }),
}));
it("targets only the last focused field and keeps currency steps out of durations", () => {
  render(
    <FormDrawer open onOpenChange={() => {}} title="İş" onSubmit={() => {}}>
      <label>
        Tutar
        <input type="number" defaultValue={25} />
      </label>
      <label>
        Saat
        <input type="number" step="0.5" defaultValue={1} />
      </label>
      <label>
        Tarih
        <input type="date" />
      </label>
    </FormDrawer>,
  );
  const money = screen.getByLabelText("Tutar"),
    hours = screen.getByLabelText("Saat");
  fireEvent.focus(money);
  fireEvent.click(screen.getByRole("button", { name: "+500 ₺" }));
  expect(money).toHaveValue(525);
  fireEvent.focus(hours);
  expect(screen.queryByRole("button", { name: "+500 ₺" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "+0.5" }));
  expect(hours).toHaveValue(1.5);
  expect(money).toHaveValue(525);
  fireEvent.focus(screen.getByLabelText("Tarih"));
  fireEvent.click(screen.getByRole("button", { name: "Yarın" }));
  expect(screen.getByLabelText("Tarih")).not.toHaveValue("");
});
