import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const preferences = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock("@capacitor/preferences", () => ({ Preferences: preferences }));

import { LanguageProvider, useLanguage } from "./language";

function LanguageProbe() {
  const { language, setLanguage, t } = useLanguage();
  return <div><span>{language}</span><button onClick={() => setLanguage("en")}>{t("Giriş yap")}</button></div>;
}

describe("LanguageProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    preferences.get.mockReset();
    preferences.set.mockReset().mockResolvedValue(undefined);
  });

  it("dil seçimini anında arayüze ve kalıcı depolamaya uygular", async () => {
    preferences.get.mockResolvedValue({ value: null });
    render(<LanguageProvider><LanguageProbe /></LanguageProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Giriş yap" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy());
    expect(localStorage.getItem("saha-language")).toBe("en");
    expect(document.documentElement.lang).toBe("en-US");
    expect(preferences.set).toHaveBeenCalledWith({ key: "saha-language", value: "en" });
  });

  it("daha yeni yerel seçimi eski Capacitor değerine ezdirmez", async () => {
    localStorage.setItem("saha-language", "en");
    preferences.get.mockResolvedValue({ value: "tr" });
    render(<LanguageProvider><LanguageProbe /></LanguageProvider>);

    await waitFor(() => expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy());
    await waitFor(() => expect(preferences.set).toHaveBeenCalledWith({ key: "saha-language", value: "en" }));
    expect(document.documentElement.lang).toBe("en-US");
  });
});
