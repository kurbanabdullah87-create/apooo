export function navigateApp(path: string) {
  if (typeof window === "undefined" || !path.startsWith("/") || path.startsWith("//")) return;
  window.dispatchEvent(new CustomEvent("saha-navigate", { detail: path }));
}
