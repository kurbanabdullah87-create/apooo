import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mutate = vi.hoisted(() => vi.fn());

vi.mock("@/lib/data", () => ({ useUpsert: () => ({ isPending: false, mutate }) }));
vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { canUseFeature: () => true } }) }));
vi.mock("@/lib/language", () => ({ useLanguage: () => ({ t: (value: string) => value }) }));
vi.mock("@/components/app/PlanUpgradeCTA", () => ({ PlanUpgradeCTA: () => null }));
vi.mock("./FormDrawer", () => ({
  FormDrawer: ({
    children,
    title,
    onSubmit,
  }: {
    children: ReactNode;
    title: string;
    onSubmit: () => void;
  }) => (
    <section role="dialog" aria-label={title}>
      {children}
      <button type="button" onClick={onSubmit}>
        Kaydet
      </button>
    </section>
  ),
}));

import { CustomerForm } from "./CustomerForm";

describe("CustomerForm", () => {
  beforeEach(() => mutate.mockClear());

  it("müşteriyi ve isteğe bağlı e-postayı doğrulayıp kayda yollar", async () => {
    render(<CustomerForm open onOpenChange={vi.fn()} />);
    await waitFor(() => expect(document.querySelectorAll("input")[0]).toBeTruthy());
    const inputs = document.querySelectorAll("input");
    fireEvent.change(inputs[0]!, { target: { value: "Örnek Müşteri" } });
    fireEvent.change(inputs[1]!, { target: { value: "MUSTERI@EXAMPLE.COM" } });
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));

    expect(mutate).toHaveBeenCalledOnce();
    expect(mutate.mock.calls[0]?.[0]).toMatchObject({
      name: "Örnek Müşteri",
      email: "musteri@example.com",
    });
  });

  it("geçersiz e-postada kayıt isteği göndermez", async () => {
    render(<CustomerForm open onOpenChange={vi.fn()} />);
    await waitFor(() => expect(document.querySelectorAll("input")[0]).toBeTruthy());
    const inputs = document.querySelectorAll("input");
    fireEvent.change(inputs[0]!, { target: { value: "Örnek Müşteri" } });
    fireEvent.change(inputs[1]!, { target: { value: "hatalı" } });
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));

    expect(mutate).not.toHaveBeenCalled();
  });
});
