import { useSyncExternalStore } from "react";

export const apprenticeSections = ["panel", "takvim", "odemeler", "izinler", "ayarlar", "sifre"] as const;
export type ApprenticeSection = typeof apprenticeSections[number];
function snapshot(): ApprenticeSection {
  const hash = typeof window === "undefined" ? "" : window.location.hash.slice(1);
  return apprenticeSections.find(s => s === hash) ?? "panel";
}
function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}
export function useApprenticeSection() {
  return useSyncExternalStore(subscribe, snapshot, () => "panel" as const);
}
