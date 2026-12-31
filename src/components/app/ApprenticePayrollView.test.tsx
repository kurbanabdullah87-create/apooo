import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApprenticePayrollView } from "./ApprenticePayrollView";

const mocks = vi.hoisted(() => ({ pdf: vi.fn(async () => new Blob(["pdf"], { type: "application/pdf" })), save: vi.fn() }));
vi.mock("@/lib/payroll-monthly-pdf", () => ({ buildMonthlyPayrollPdf: mocks.pdf }));
vi.mock("@/lib/file-transfer", () => ({ saveFile: mocks.save }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("çırak yevmiye görünümü", () => {
  it("ödeme görünümünde yalnız okuma ve arama sunar", () => {
    render(<ApprenticePayrollView section="odemeler" name="Çalışan" loading={false} failed={false} retry={() => {}} records={[
      { id: "2", kind: "advance", created_at: "2026-12-11", payload: { date: "2026-12-11", amount: 100 } },
    ]}/>);
    fireEvent.change(screen.getByLabelText("Yevmiye dönemi"), { target: { value: "2026-12" } });
    fireEvent.change(screen.getByLabelText("Hareketlerde ara"), { target: { value: "bulunmayan" } });
    expect(screen.getByText("Bu dönem için kayıt yok.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /düzenle|sil|ekle/i })).toBeNull();
    expect(screen.getByRole("link", { name: "Takvim" }).getAttribute("href")).toBe("#takvim");
  });
  it("günü salt okunur gösterir ve seçili dönemin PDF'ini indirir", async () => {
    render(<ApprenticePayrollView name="Mert" loading={false} failed={false} retry={() => {}} records={[
      { id: "1", kind: "payroll", created_at: "2026-12-10", payload: { date: "2026-12-10", days: 1, rate: 1000 } },
      { id: "2", kind: "advance", created_at: "2026-12-11", payload: { date: "2026-12-11", amount: 100 } },
    ]}/>);
    fireEvent.change(screen.getByLabelText("Yevmiye dönemi"), { target: { value: "2026-12" } });
    fireEvent.click(screen.getByRole("button", { name: "10" }));
    expect(screen.getAllByText("10.12.2026").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /düzenle|sil|ekle/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "PDF indir" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalled());
    expect(mocks.pdf).toHaveBeenCalledWith("Mert", "İşveren", "2026-12", expect.arrayContaining([
      expect.objectContaining({ kind: "payroll", amount: 1000 }),
      expect.objectContaining({ kind: "advance", amount: 100 }),
    ]));
  });
});
