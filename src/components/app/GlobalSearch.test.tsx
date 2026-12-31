import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GlobalSearch } from "./GlobalSearch";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => {
  class Query {
    select() { return this; }
    ilike() { return this; }
    order() { return this; }
    limit() { return this; }
    eq() { return this; }
    filter() { return this; }
    abortSignal() { return request(); }
  }
  return { supabase: { from: () => new Query() } };
});
vi.mock("@/lib/work-profile-context", () => ({ useBusinessProfile: () => ({ isUsta: false, loading: false }) }));

describe("GlobalSearch", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });
  afterEach(() => { vi.restoreAllMocks(); request.mockReset(); });

  it("clears recent searches on this device", () => {
    localStorage.setItem("saha.search.recent.v1", JSON.stringify(["Montaj"]));
    render(<GlobalSearch open onOpenChange={() => {}} onPick={() => {}} />);
    expect(screen.getByText("Montaj")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Temizle" }));
    expect(screen.queryByText("Montaj")).not.toBeInTheDocument();
    expect(localStorage.getItem("saha.search.recent.v1")).toBeNull();
  });
});
  it("retries a failed search", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    request.mockResolvedValueOnce({ error: { message: "offline" } }).mockResolvedValueOnce({ data: [], error: null });
    render(<GlobalSearch open initialQuery="Montaj" onOpenChange={() => {}} onPick={() => {}} />);
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Yeniden dene" }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Sonuç yok")).toBeInTheDocument();
  });
