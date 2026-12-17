import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Share } from "@capacitor/share";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

type NativeSecurityStatus = { compromised: boolean; reasons: string[] };
type NativeSecurityPlugin = { getStatus(): Promise<NativeSecurityStatus> };
const NativeSecurity = registerPlugin<NativeSecurityPlugin>("NativeSecurity");
let initialized = false;

declare global {
  interface Window { __NATIVE_SECURITY_STATUS__?: NativeSecurityStatus }
}

export function isNativeSecurityCompromised() {
  return window.__NATIVE_SECURITY_STATUS__?.compromised === true;
}

export async function initNativeAndroid() {
  if (!Capacitor.isNativePlatform() || initialized) return;
  initialized = true;
  document.documentElement.dataset.nativeShell = "true";

  // Never keep the native splash visible while waiting for optional security or
  // system-bar plugins; either plugin may be slow on a cold Android launch.
  void SplashScreen.hide().catch(() => undefined);
  void StatusBar.setStyle({ style: Style.Light }).catch(() => undefined);
  void StatusBar.setBackgroundColor({ color: "#0c1d20" }).catch(() => undefined);
  void NativeSecurity.getStatus().then((status) => {
    window.__NATIVE_SECURITY_STATUS__ = status;
    if (status.compromised) {
      window.dispatchEvent(new CustomEvent("saha-native-security", { detail: status }));
      toast.warning("Cihaz güvenliği zayıf olabilir.");
      toast.warning("Cihaz güvenlik kontrolünde risk bulundu. Finans kayıtları sınırlandırıldı.");
    }
  }).catch(() => {
    window.__NATIVE_SECURITY_STATUS__ = { compromised: false, reasons: [] };
  });

  let consumedDeepLink = "";
  const handleAuthDeepLink = async (value: string) => {
    try {
      const url = new URL(value);
      if (url.protocol !== "com.sahav2.app:") return;
      const callback = url.hostname === "auth-callback" || (url.hostname === "auth" && url.pathname === "/callback");
      const resetPassword = url.hostname === "auth" && url.pathname === "/reset-password";
      if (!callback && !resetPassword) return;
      if (resetPassword) {
        if (consumedDeepLink === value) return;
        consumedDeepLink = value;
        window.dispatchEvent(new CustomEvent("saha-auth-deeplink", { detail: { type: "reset-password", href: `${url.search}${url.hash}` } }));
        return;
      }
      const code = url.searchParams.get("code");
      const error = url.searchParams.get("error_description") || url.searchParams.get("error");
      if (!code && !error) return;
      const consumed = code || `${url.searchParams.get("error")}:${error}`;
      try {
        if (sessionStorage.getItem("saha:oauth-consumed") === consumed || consumedDeepLink === consumed) return;
        sessionStorage.setItem("saha:oauth-consumed", consumed);
      } catch { if (consumedDeepLink === consumed) return; }
      consumedDeepLink = consumed;
      await Browser.close().catch(() => undefined);
      if (error) {
        window.dispatchEvent(new CustomEvent("saha-auth-deeplink", { detail: { type: "oauth-error", message: error } }));
        return;
      }
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code!);
      if (exchangeError) throw exchangeError;
      window.dispatchEvent(new CustomEvent("saha-auth-deeplink", { detail: { type: "oauth-success" } }));
    } catch (error) {
      window.dispatchEvent(new CustomEvent("saha-auth-deeplink", { detail: { type: "oauth-error", message: error instanceof Error ? error.message : "OAuth doğrulanamadı" } }));
    }
  };
  await App.addListener("appUrlOpen", ({ url }) => handleAuthDeepLink(url));
  const launchUrl = await App.getLaunchUrl().catch(() => undefined);
  if (launchUrl?.url) handleAuthDeepLink(launchUrl.url);

  let lastBackPress = 0;
  await App.addListener("backButton", ({ canGoBack }) => {
    const openSurface = document.querySelector('[role="dialog"][data-state="open"], [data-vaul-drawer][data-state="open"], [data-state="open"][data-radix-popper-content-wrapper]');
    if (openSurface) {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      return;
    }
    if (canGoBack || window.history.length > 1) {
      window.history.back();
      return;
    }
    const now = Date.now();
    if (now - lastBackPress < 2000) void App.exitApp();
    else {
      lastBackPress = now;
      toast("Çıkmak için tekrar basın");
    }
  });

  let backgroundedAt = 0;
  await App.addListener("appStateChange", ({ isActive }) => {
    if (!isActive) backgroundedAt = Date.now();
    else if (backgroundedAt && Date.now() - backgroundedAt > 120_000) {
      window.dispatchEvent(new Event("saha-lock"));
      backgroundedAt = 0;
    }
  });
  requestAnimationFrame(() => void SplashScreen.hide().catch(() => undefined));
}

export async function triggerHaptic(type: "light" | "medium" | "success" | "warning" = "light") {
  if (!Capacitor.isNativePlatform()) return;
  if (type === "success" || type === "warning") await Haptics.notification({ type: type === "success" ? NotificationType.Success : NotificationType.Warning }).catch(() => undefined);
  else await Haptics.impact({ style: type === "medium" ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => undefined);
}

export async function shareNativeFileOrText(input: { title: string; text?: string; url?: string; file?: File }) {
  const shareDetails = {
    title: input.title,
    ...(input.text ? { text: input.text } : {}),
    ...(input.url ? { url: input.url } : {}),
  };
  if (Capacitor.isNativePlatform()) {
    if (input.file) {
      const bytes = new Uint8Array(await input.file.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      const saved = await Filesystem.writeFile({
        path: `share/${crypto.randomUUID()}-${input.file.name.replace(/[^\w.-]/g, "_")}`,
        data: btoa(binary),
        directory: Directory.Cache,
        recursive: true,
      });
      await Share.share({ ...shareDetails, files: [saved.uri], dialogTitle: input.title });
      return;
    }
    await Share.share({ ...shareDetails, dialogTitle: input.title });
    return;
  }
  if (navigator.share) {
    await navigator.share(shareDetails);
    return;
  }
  if (input.url) window.open(input.url, "_blank", "noopener,noreferrer");
}
