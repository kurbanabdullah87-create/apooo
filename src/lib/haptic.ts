import { Capacitor } from "@capacitor/core";

export function haptic(ms: number | number[] = 12) {
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    void import("@/lib/native/androidBridge").then(({ triggerHaptic }) => triggerHaptic(Array.isArray(ms) ? "medium" : ms > 20 ? "medium" : "light"));
    return;
  }
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      /* ignore */
    }
  }
}
