import { Capacitor } from "@capacitor/core";

export async function initializeOffline() {
  if (Capacitor.isNativePlatform()) return;
  if (!("serviceWorker" in navigator)) return;
  const h = location.hostname;
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const blocked =
    ios || !import.meta.env.PROD ||
    window.self !== window.top ||
    h.startsWith("id-preview--") ||
    h.startsWith("preview--") ||
    ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some(
      (d) => h === d || h.endsWith("." + d),
    ) ||
    new URLSearchParams(location.search).get("sw") === "off";
  if (blocked) {
    const registrations = await navigator.serviceWorker.getRegistrations().catch(() => []);
    await Promise.all(
      registrations
        .filter((r) =>
          [r.active, r.installing, r.waiting].some(
            (w) => w && new URL(w.scriptURL).pathname === "/sw.js",
          ),
        )
        .map((r) => r.unregister().catch(() => false)),
    );
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    void registration.update().catch(() => undefined);
  } catch (error) {
    // Offline support is optional; a registration issue must never break app startup.
    console.warn("[PWA] Service worker registration failed", error);
  }
}
