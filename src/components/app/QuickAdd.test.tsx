import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/ui/drawer", () => ({
  Drawer: ({ children, open }: { children: ReactNode; open: boolean }) =>
    open ? <div role="dialog">{children}</div> : null,
  DrawerContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}));

vi.mock("./forms/CustomerForm", () => ({
  CustomerForm: ({ onOpenChange }: { onOpenChange: (open: boolean) => void }) => (
    <div data-testid="customer-form">
      <button onClick={() => onOpenChange(false)}>Kapat müşteri</button>
    </div>
  ),
}));
vi.mock("./forms/ExpenseForm", () => ({ ExpenseForm: () => <div data-testid="expense-form" /> }));
vi.mock("./forms/TransactionForm", () => ({
  TransactionForm: () => <div data-testid="transaction-form" />,
}));

import { QuickAdd } from "./QuickAdd";

describe("QuickAdd", () => {
  beforeEach(() => vi.clearAllMocks());

  it("müşteri seçimini form açılana kadar korur", () => {
    const onOpenChange = vi.fn();
    render(<QuickAdd open onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Yeni müşteri" }));

    expect(screen.getByTestId("customer-form")).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("hızlı işlemden gelen müşteri formu seçim penceresi beklemeden açar", () => {
    render(<QuickAdd open initialKind="customer" onOpenChange={vi.fn()} />);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByTestId("customer-form")).toBeTruthy();
  });

  it("kapatılmış hızlı ekleme durumu müşteri formunu tekrar açmaz", () => {
    render(<QuickAdd open={false} initialKind="customer" onOpenChange={vi.fn()} />);

    expect(screen.queryByTestId("customer-form")).toBeNull();
  });

  it("form kapatılınca hızlı ekleme görünümünü de kapatır", () => {
    const onOpenChange = vi.fn();
    render(<QuickAdd open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Yeni müşteri" }));
    fireEvent.click(screen.getByRole("button", { name: "Kapat müşteri" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
