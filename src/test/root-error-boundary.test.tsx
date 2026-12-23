import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/router", () => ({ setRouterAuthState: vi.fn() }));
import { RuntimeErrorBoundary } from "@/routes/__root";

function FailingChild(): never {
  throw new Error("test render failure");
}

describe("runtime error boundary", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows the error and a retry action instead of an empty page", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<RuntimeErrorBoundary><FailingChild /></RuntimeErrorBoundary>);
    expect(screen.getByRole("heading", { name: "Uygulama hatası" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("test render failure");
    expect(screen.getByRole("button", { name: "Yeniden dene" })).toBeInTheDocument();
  });
});
