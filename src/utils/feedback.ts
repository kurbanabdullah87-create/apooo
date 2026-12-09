import { haptic } from "@/lib/haptic";
import { sound } from "@/utils/sound";

export const feedback = {
  tap() { haptic.light(); },
  toggle() { sound.toggle(); haptic(10); },
  swipe() { haptic.medium(); },
  success() { haptic.success(); },
  delete() { haptic.warning(); },
  coin() { sound.coin(); haptic(10); },
};
