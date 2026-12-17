export type MotionMode = "full" | "subtle" | "off";

const STORAGE_KEY = "app_animations";
const MODES: readonly MotionMode[] = ["full", "subtle", "off"];

export function getMotion(): MotionMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return MODES.includes(stored as MotionMode) ? (stored as MotionMode) : "full";
  } catch {
    return "full";
  }
}

export function setMotion(mode: MotionMode): void {
  if (!MODES.includes(mode)) return;
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.motion = mode;
    root.dataset.motionHeavy = typeof navigator !== "undefined" && (navigator.hardwareConcurrency ?? 0) > 4 ? "true" : "false";
    root.classList.toggle("no-animations", mode === "off");
    root.classList.toggle("subtle-animations", mode === "subtle");
  }
  try { localStorage.setItem(STORAGE_KEY, mode); } catch { /* Motion remains active for this session. */ }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<MotionMode>("motion-change", { detail: mode }));
}

export function initializeMotion(): void {
  setMotion(getMotion());
}
