import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RuntimeErrorBoundary } from "@/routes/__root";

function FailingChild(): never {
  throw new Error("test render failure");
}

describe("runtime error boundary", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows a safe error and a retry action instead of an empty page", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<RuntimeErrorBoundary><FailingChild /></RuntimeErrorBoundary>);
    expect(screen.getByRole("heading", { name: "Sayfa açılamadı" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).not.toHaveTextContent("test render failure");
    expect(screen.getByRole("button", { name: "Yeniden dene" })).toBeInTheDocument();
  });
});
