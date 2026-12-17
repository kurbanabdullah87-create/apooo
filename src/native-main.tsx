import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";
import "./styles.css";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { setRouterAuthState } from "./router";
import { stopAuthBounce } from "@/lib/auth-bounce";

const router = getRouter();
window.addEventListener("saha-auth-deeplink", (event) => {
  const detail = (event as CustomEvent<{ type: string; message?: string; href?: string }>).detail;
  window.setTimeout(() => {
    if (detail.type === "oauth-success") {
      void (async () => {
        try {
          const { data, error } = await supabase.auth.getUser();
          if (error || !data.user) throw error ?? new Error("Oturum doğrulanamadı");
          setRouterAuthState(true);
          const { error: profileError } = await supabase.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
          if (profileError) throw profileError;
          await router.navigate({ to: "/panel", replace: true });
        } catch {
          setRouterAuthState(false);
          stopAuthBounce();
          toast.error("Oturum doğrulanamadı. Yeniden giriş yapın.");
          await router.navigate({ to: "/auth", replace: true });
        }
      })();
      return;
    }
    if (detail.type === "oauth-error") {
      setRouterAuthState(false);
      stopAuthBounce();
      toast.error(detail.message || "Google girişi tamamlanamadı.");
      void router.navigate({ to: "/auth", replace: true });
      return;
    }
    if (detail.type === "reset-password") {
      const target = new URL(detail.href || "/auth/reset-password", window.location.origin);
      void router.navigate({ to: "/auth/reset-password" as never, search: Object.fromEntries(target.searchParams) as never, hash: target.hash as never, replace: true });
    }
  }, 0);
});

if (Capacitor.isNativePlatform()) void import("@/lib/native/androidBridge").then((module) => module.initNativeAndroid());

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
    <RouterProvider router={router} />
  </StrictMode>,
);
