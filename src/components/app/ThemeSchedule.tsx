import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/lib/language";

type Schedule = { enabled:boolean; light:string; dark:string };
const key="saha-theme-schedule", defaults:Schedule={enabled:false,light:"07:00",dark:"19:00"};
export function scheduledMode(s:Schedule, time:string) {
  if(!s.enabled || !/^\d{2}:\d{2}$/.test(s.light) || !/^\d{2}:\d{2}$/.test(s.dark) || s.light===s.dark) return null;
  const light=s.light<s.dark?time>=s.light&&time<s.dark:time>=s.light||time<s.dark;
  return light?"soft-light":"obsidian";
}
function loadSchedule():Schedule {
  try {return {...defaults,...JSON.parse(localStorage.getItem(key)||"{}")};} catch {return defaults;}
}
function applyMode(mode:string) {
  const root=document.documentElement;
  root.dataset.appTheme=mode;
  root.dataset.appMode=mode==="soft-light"||mode==="atolye-acik"?"light":"dark";
  root.classList.toggle("dark",root.dataset.appMode==="dark");
  const meta=document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if(meta) meta.content=root.dataset.appMode==="light"?"#f4f6f9":"#070b14";
}
export function useThemeSchedule() {
  useEffect(()=>{
    const apply=()=>{
      const d=new Date(), time=String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
      const mode=scheduledMode(loadSchedule(),time);
      if(mode) applyMode(mode);
    };
    apply();const timer=window.setInterval(apply,15000);
    window.addEventListener("saha-theme-schedule",apply);
    window.addEventListener("visibilitychange",apply);
    return ()=>{clearInterval(timer);window.removeEventListener("saha-theme-schedule",apply);window.removeEventListener("visibilitychange",apply);};
  },[]);
}
export function ThemeScheduleSettings() {
  const {t}=useLanguage();
  const [schedule,setSchedule]=useState(loadSchedule);
  function change(next:Schedule) {
    setSchedule(next);
    try {localStorage.setItem(key,JSON.stringify(next));if(!next.enabled) applyMode(localStorage.getItem("app_theme")||"obsidian");} catch { /* Storage may be unavailable. */ }
    window.dispatchEvent(new Event("saha-theme-schedule"));
  }
  return <section className="space-y-3 rounded-2xl border bg-card p-4">
    <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={schedule.enabled} onChange={e=>change({...schedule,enabled:e.target.checked})}/>{t("Temayı saate göre değiştir")}</label>
    <div className="grid grid-cols-2 gap-3">{([["light","Açık tema başlangıcı"],["dark","Koyu tema başlangıcı"]] as const).map(([k,l])=><label key={k} className="grid gap-1 text-sm">{t(l)}<Input type="time" value={schedule[k]} onChange={e=>change({...schedule,[k]:e.target.value})}/></label>)}</div>
  </section>;
}
