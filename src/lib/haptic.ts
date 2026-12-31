import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { sound } from "@/utils/sound";
import { getAppearance } from "@/lib/motion";

export function haptic(ms: number | number[] = 12) {
  const strength=getAppearance().haptic;
  if(strength==="off") return;
  try { if (typeof localStorage !== "undefined" && localStorage.getItem("isSoundEnabled") === "false") return; } catch { /* Feedback remains available if storage is blocked. */ }
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    const style = strength==="strong" ? ImpactStyle.Heavy : strength==="light" ? ImpactStyle.Light :
      Array.isArray(ms) || ms > 20 ? ImpactStyle.Medium : ImpactStyle.Light;
    try { void Haptics.impact({ style }).catch(() => undefined); } catch { /* Haptics must never block a button action. */ }
    return;
  }
  // Web vibration is not required for the Vercel app and can block/serialize
  // input handling on some Android WebViews. Keep feedback native-only.
}

export namespace haptic {
  export const light = () => { haptic(10); };
  export const medium = () => { sound.swipe(); haptic(24); };
  export const success = () => {
    sound.success();
    if(getAppearance().haptic==="off") return;
    if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
      try { void Haptics.notification({ type: NotificationType.Success }).catch(() => undefined); } catch { /* Haptics must never block a successful action. */ }
      return;
    }
    haptic([8, 42, 12]);
  };
  export const warning = () => {
    sound.delete();
    if(getAppearance().haptic==="off") return;
    if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
      try { void Haptics.notification({ type: NotificationType.Warning }).catch(() => undefined); } catch { /* Haptics must never block a delete action. */ }
      return;
    }
    haptic([20, 45, 20]);
  };
}
