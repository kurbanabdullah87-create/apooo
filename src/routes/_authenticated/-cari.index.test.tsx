import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const { mutate, useTransactions } = vi.hoisted(() => ({ mutate: vi.fn(), useTransactions: vi.fn(() => ({ data: [] })) }));
vi.mock("@/lib/data", () => ({
  useCustomers: () => ({ data: [], isLoading: false }),
  useTransactions,
  useUndoableDelete: () => vi.fn(),
  useUpsert: () => ({ isPending: false, mutate }),
}));
vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { canUseFeature: () => true } }) }));
vi.mock("@/lib/language", () => ({ useLanguage: () => ({ t: (value: string) => value }) }));
vi.mock("@/components/ui/debounced-search-input", () => ({
  DebouncedSearchInput: () => <input aria-label="Müşteri ara" />,
}));
vi.mock("@/components/app/SwipeRow", () => ({ SwipeRow: ({ children }: { children: ReactNode }) => <>{children}</> }));

import { CariList } from "./cari.index";

describe("CariList müşteri ekleme", () => {
  it("Yeni müşteri düğmesine basınca formu açar", () => {
    render(<CariList />);

    fireEvent.click(screen.getByRole("button", { name: "Yeni müşteri ekle" }));

    expect(screen.getByRole("dialog", { name: "Yeni müşteri" })).toBeTruthy();
  });

  it("müşteri yokken cari hareketlerinin tamamını sorgulamaz", () => {
    render(<CariList />);

    expect(useTransactions).toHaveBeenCalledWith(false);
  });
});
