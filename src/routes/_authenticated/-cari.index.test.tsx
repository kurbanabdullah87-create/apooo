import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const { mutate, useTransactions } = vi.hoisted(() => ({ mutate: vi.fn(), useTransactions: vi.fn(() => ({ data: [] })) }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-router")>(),
  Link: ({ to, preload, ...props }: { to: string; preload?: boolean } & ComponentProps<"a">) => {
    void preload;
    return <a href={to} {...props} />;
  },
}));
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
vi.mock("@/components/app/OperationsToolkit", () => ({ OperationsToolkit: () => null }));

import { CariList } from "./cari.index";

describe("CariList müşteri ekleme", () => {
  it("Yeni müşteri düğmesi sade oluşturma sayfasına gider", () => {
    render(<CariList />);
    expect(screen.getByRole("link", { name: "Yeni müşteri ekle" })).toHaveAttribute("href", "/cari/yeni");
  });

  it("müşteri yokken cari hareketlerinin tamamını sorgulamaz", () => {
    render(<CariList />);

    expect(useTransactions).toHaveBeenCalledWith(false);
  });
});
