import { useEffect, useRef, useState, useSyncExternalStore } from "react";
export type MotionMode = "full" | "subtle" | "off";
export const MOTION_DURATION = { fast:120, normal:200, slow:320 } as const;
export const MOTION_EASE = "cubic-bezier(.2,.75,.25,1)";
export type AppearancePreferences = { aurora:boolean; powerSaving:boolean; oled:boolean; reduceTransparency:boolean; haptic:"off"|"light"|"normal"|"strong" };
const defaultAppearance:AppearancePreferences = {aurora:true,powerSaving:false,oled:false,reduceTransparency:false,haptic:"normal"};
const APPEARANCE_KEY = "saha-appearance-motion";
let visibilityInitialized = false;
export function getAppearance():AppearancePreferences {
  try {
    const p=JSON.parse(localStorage.getItem(APPEARANCE_KEY)??"{}") as Partial<AppearancePreferences>;
    return {aurora:typeof p.aurora==="boolean"?p.aurora:true,powerSaving:typeof p.powerSaving==="boolean"?p.powerSaving:false,
      oled:p.oled === true,reduceTransparency:p.reduceTransparency === true,
      haptic:["off","light","normal","strong"].includes(String(p.haptic))?p.haptic!:defaultAppearance.haptic};
  } catch { return defaultAppearance; }
}
export function setAppearance(p:AppearancePreferences) {
  try { localStorage.setItem(APPEARANCE_KEY,JSON.stringify(p)); } catch { /* Oturum boyunca uygulanır. */ }
  if(typeof document!=="undefined") {
    document.documentElement.dataset.aurora=String(p.aurora);
    document.documentElement.dataset.powerSaving=String(p.powerSaving);
    document.documentElement.dataset.oled=String(p.oled);
    document.documentElement.dataset.reduceTransparency=String(p.reduceTransparency);
  }
  if(typeof window!=="undefined") window.dispatchEvent(new Event("appearance-motion-change"));
}
export function lowMotionDevice() {
  if(typeof navigator==="undefined") return true;
  const n=navigator as Navigator & {deviceMemory?:number;connection?:{saveData?:boolean}};
  return (n.deviceMemory!=null&&n.deviceMemory<=2)||(n.hardwareConcurrency>0&&n.hardwareConcurrency<=4)||Boolean(n.connection?.saveData);
}
function subscribeMotion(callback:()=>void) {
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  window.addEventListener("motion-change",callback); window.addEventListener("appearance-motion-change",callback);
  media.addEventListener("change",callback);
  return ()=>{window.removeEventListener("motion-change",callback);window.removeEventListener("appearance-motion-change",callback);media.removeEventListener("change",callback);};
}
function motionSnapshot():MotionMode {
  if(typeof window==="undefined"||window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "off";
  const mode=getMotion();
  return mode==="full"&&(lowMotionDevice()||getAppearance().powerSaving)?"subtle":mode;
}
export function useMotionLevel() { return useSyncExternalStore(subscribeMotion,motionSnapshot,()=>"off" as MotionMode); }
export function useInViewMotion(count=1) {
  const ref=useRef<HTMLDivElement>(null), [seen,setSeen]=useState(false), mode=useMotionLevel();
  useEffect(()=>{
    const el=ref.current;
    if(!el||seen||mode!=="full"||count>=50) return;
    if(typeof IntersectionObserver==="undefined") {setSeen(true);return;}
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setSeen(true);observer.disconnect();}});
    observer.observe(el); return ()=>observer.disconnect();
  },[seen,mode,count]);
  return {ref,animate:seen&&mode==="full"&&count<50};
}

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
    root.dataset.motionHeavy = lowMotionDevice() ? "false" : "true";
    root.classList.toggle("no-animations", mode === "off");
    root.classList.toggle("subtle-animations", mode === "subtle");
  }
  try { localStorage.setItem(STORAGE_KEY, mode); } catch { /* Motion remains active for this session. */ }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<MotionMode>("motion-change", { detail: mode }));
}

export function initializeMotion(): void {
  setMotion(getMotion());
  setAppearance(getAppearance());
  if(typeof document!=="undefined"&&!visibilityInitialized) {
    visibilityInitialized=true;
    const update=()=>{document.documentElement.dataset.pageHidden=String(document.hidden);};
    update(); document.addEventListener("visibilitychange",update);
  }
}
