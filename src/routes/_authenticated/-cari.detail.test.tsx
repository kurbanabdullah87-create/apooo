import { fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  removeCustomer: vi.fn(),
  navigate: vi.fn(),
  saveJob: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (_options: unknown) => ({ useParams: () => ({ id: "customer-1" }) }),
  Link: ({ children, to, ...props }: PropsWithChildren<{ to: string }>) => <a href={to} {...props}>{children}</a>,
  useNavigate: () => state.navigate,
}));
vi.mock("@/lib/data", () => ({
  useCustomers: () => ({ data: [{ id: "customer-1", name: "Deneme Müşteri", email: null, phone: null, address: null, rating: 0, notes: null, credit_limit: 0, payment_due_days: 15, is_blocked: false, latitude: null, longitude: null, created_at: "2026-01-01T00:00:00.000Z" }] }),
  useTransactions: () => ({ data: [
    { id: "debt-1", customer_id: "customer-1", kind: "debt", amount: 300, occurred_on: "2026-12-01", description: "İş bedeli", method: null, material_cost: 0 },
    { id: "payment-1", customer_id: "customer-1", kind: "payment", amount: 100, occurred_on: "2026-12-02", description: "Tahsilat", method: "Nakit", material_cost: 0 },
  ] }),
  useUndoableDelete: () => state.removeCustomer,
}));
vi.mock("@/lib/work", () => ({
  pageHead: () => ({}),
  useRecords: (kind: string) => ({ data: kind === "settings" ? [{ payload: { business: "Test" } }] : [{ id: "job-1", owner_id: "owner-1", created_at: "2026-12-03", payload: { customer_id: "customer-1", title: "Musluk tamiri", date: "2026-12-03", status: "Tamamlandı", price: 500 } }] }),
  useSaveRecord: () => ({ isPending: false, mutate: state.saveJob }),
}));
vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { canUseFeature: () => true } }) }));
vi.mock("@/components/app/forms/CustomerForm", () => ({ CustomerForm: ({ open }: { open: boolean }) => open ? <div role="dialog" aria-label="Müşteri düzenleme"/> : null }));
vi.mock("@/components/app/forms/TransactionForm", () => ({ TransactionForm: ({ open, defaultKind }: { open: boolean; defaultKind: string }) => open ? <div role="dialog" aria-label={`${defaultKind} formu`}/> : null }));
vi.mock("@/components/app/MessageSheet", () => ({ MessageSheet: ({ open }: { open: boolean }) => open ? <div role="dialog" aria-label="Mesaj formu"/> : null }));
vi.mock("@/components/app/CustomerJobPhotos", () => ({ CustomerJobPhotos: () => null }));
vi.mock("@/lib/receipt", () => ({ buildReceipt: vi.fn(), shareOrDownload: vi.fn() }));

import { CustomerDetail } from "./cari.$id";

describe("Cari müşteri detayındaki temel işlemler", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("borç ve tahsilat düğmeleri ilgili formu açar", () => {
    render(<CustomerDetail/>);
    fireEvent.click(screen.getByRole("button", { name: "Borç" }));
    expect(screen.getByRole("dialog", { name: "debt formu" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tahsilat" }));
    expect(screen.getByRole("dialog", { name: "payment formu" })).toBeTruthy();
  });

  it("hesap dökümü filtresi seçili hareket türünü gösterir", () => {
    render(<CustomerDetail/>);
    fireEvent.click(screen.getByRole("button", { name: "Tahsilatlar" }));
    expect(screen.getAllByText("Tahsilat").length).toBeGreaterThan(0);
    expect(screen.queryByText("İş bedeli")).toBeNull();
  });

  it("iş geçmişi düğmesi ve müşteri silme geri alınıp izlenebilir işlemi tetikler", () => {
    render(<CustomerDetail/>);
    fireEvent.click(screen.getByRole("button", { name: /Musluk tamiri/ }));
    expect(state.navigate).toHaveBeenCalledWith({ to: "/isler", search: { job: "job-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Müşteriyi sil" }));
    expect(state.removeCustomer).toHaveBeenCalledWith("customer-1", "Deneme Müşteri için silme işlemi başlatıldı.");
    expect(state.navigate).toHaveBeenLastCalledWith({ to: "/cari" });
  });

  it("düzenle düğmesi müşteri formunu açar", () => {
    render(<CustomerDetail/>);
    fireEvent.click(screen.getByRole("button", { name: "Müşteriyi düzenle" }));
    expect(screen.getByRole("dialog", { name: "Müşteri düzenleme" })).toBeTruthy();
  });
});
