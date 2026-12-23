import {APP_VERSION} from "@/config/app";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { recordNavigationTiming } from "@/lib/navigation-timing";
import { DiagnosticReport } from "./DiagnosticReport";

describe("diagnostic report", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("previews the version and recent navigation durations", () => {
    recordNavigationTiming(42.4);
    render(<DiagnosticReport />);
    fireEvent.click(screen.getByRole("button", { name: "Tanı raporu" }));
    const report = screen.getByLabelText("Rapor önizlemesi") as HTMLTextAreaElement;
    expect(report.value).toContain(`Uygulama sürümü: ${APP_VERSION}`);
    expect(report.value).toContain("Son gezinme süreleri (ms): 42");
    expect(screen.getByRole("button", { name: "Panoya kopyala" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Paylaş" })).toBeDefined();
  });
});
