import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantChat } from "./AssistantChat";

const { mutateAsync } = vi.hoisted(() => ({ mutateAsync: vi.fn(async (_row: unknown, _options: { insertOnly?: boolean }) => ({ synced: true })) }));
vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { id: "owner" }, isLoading: false }) }));
vi.mock("@/lib/work-profile-context", () => ({ useBusinessProfile: () => ({ loading: false, activeProfileId: "profile" }) }));
vi.mock("@/lib/data", () => ({
  useCustomers: () => ({ data: [{ id: "a", name: "Ahmet Kaya" }] }),
  useExpenses: () => ({ data: [] }),
  useTransactions: () => ({ data: [] }),
  useUpsert: (_table: string, options: { insertOnly?: boolean }) => ({
    isPending: false, mutateAsync: (row: unknown) => mutateAsync(row, options),
  }),
}));
vi.mock("@/lib/job-fields", () => ({ useMembers: () => [] }));
vi.mock("@/lib/work", () => ({ useRecords: () => ({ data: [] }), useSaveRecord: () => ({ isPending: false }) }));
vi.mock("@/components/app/VoiceCommandButton", () => ({ VoiceCommandButton: () => null }));
vi.mock("@/lib/assistant-engine", () => ({
  assistantDailyLimit: 100,
  replyFor: () => ({ text: "Yerel yanıt" }),
  useAssistantCloud: () => ({ enabled: false, granted: false, online: true, calls: 0, cancel: vi.fn() }),
}));

describe("AssistantChat confirmation", () => {
  beforeEach(() => {
    sessionStorage.clear();
    mutateAsync.mockClear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("writes a parsed expense only after explicit approval", async () => {
    render(<AssistantChat />);
    fireEvent.change(screen.getByRole("textbox", { name: "Mesaj" }), { target: { value: "dün 450 lira yakıt aldım" } });
    fireEvent.click(screen.getByRole("button", { name: "Gönder" }));

    expect(await screen.findByRole("region", { name: "Kayıt taslağı" })).toBeTruthy();
    expect(mutateAsync).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 450, category: "yakit" }),
      { insertOnly: true },
    ));
    expect(await screen.findByText("Kaydedildi.")).toBeTruthy();
  });
});
