const TIMING_KEY = "saha-navigation-timings";

export function appendNavigationTiming(previous: number[], duration: number): number[] {
  const valid = previous.filter((value) => Number.isFinite(value) && value >= 0);
  if (Number.isFinite(duration) && duration >= 0) valid.push(Math.round(duration));
  return valid.slice(-20);
}

export function readNavigationTimings(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(TIMING_KEY) || "[]");
    return Array.isArray(stored)
      ? stored
          .filter(
            (value): value is number =>
              typeof value === "number" && Number.isFinite(value) && value >= 0,
          )
          .slice(-20)
      : [];
  } catch {
    return [];
  }
}

export function recordNavigationTiming(duration: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      TIMING_KEY,
      JSON.stringify(appendNavigationTiming(readNavigationTimings(), duration)),
    );
  } catch {
    // Navigation remains available when storage is disabled.
  }
}
