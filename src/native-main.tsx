import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";
import "./styles.css";
import { toast } from "sonner";

if (Capacitor.isNativePlatform()) {
  document.addEventListener("focusin", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches("input, textarea, [contenteditable='true']")) return;
    if ((target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) && (target.disabled || target.readOnly)) return;
    window.setTimeout(() => {
      if (document.activeElement === target) void Keyboard.show().catch(() => undefined);
    }, 100);
  });
}

let lastGlobalErrorAt = 0;
function notifyRuntimeFailure() {
  const now = Date.now();
  if (now - lastGlobalErrorAt < 1500) return;
  lastGlobalErrorAt = now;
  toast.error("Beklenmeyen bir sorun oluştu. İşlemi yeniden deneyin.");
}

window.addEventListener("error", (event) => {
  if (import.meta.env.DEV) console.error("[APP_RUNTIME_ERROR]", event.error ?? event.message);
  notifyRuntimeFailure();
});
window.addEventListener("unhandledrejection", (event) => {
  if (import.meta.env.DEV) console.error("[APP_UNHANDLED_REJECTION]", event.reason);
  notifyRuntimeFailure();
});

const root = document.getElementById("root");
if (!root) throw new Error("Uygulama başlangıç alanı bulunamadı.");

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={getRouter()} />
  </StrictMode>,
);
