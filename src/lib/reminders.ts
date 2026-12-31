import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { nativeAlarms, nativeAlarmPermission, requestNativeAlarm, syncNativeAlarms, unlockReminderAudio, playReminderAlarm, stopReminderAlarm } from "@/lib/reminder-alarm";
import { supabase } from "@/integrations/supabase/client";
import type { Payload } from "@/lib/work";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { formatTL, todayISO } from "@/lib/finance";
import { navigateApp } from "@/lib/app-navigation";
import { useRecords } from "@/lib/work";

const shiftDate = (day: string, amount: number) => {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return date.toLocaleDateString("sv-SE");
};
const MAX_REMINDER_NOTIFICATIONS_PER_TICK = 12;
function remindersEnabled() {
  try { return localStorage.getItem("saha-reminders-enabled") !== "false"; } catch { return false; }
}

export const REMIND_OPTIONS = [
  { value: "0", label: "Tam zamanında" },
  { value: "10", label: "10 dk önce" },
  { value: "30", label: "30 dk önce" },
  { value: "60", label: "1 saat önce" },
  { value: "1440", label: "1 gün önce" },
];

export const apptStart = (p: Payload) => Date.parse(`${p.date}T${p.time || "09:00"}:00`);

export const notifySupported = () => typeof window !== "undefined" && (nativeAlarms() || "Notification" in window);

export async function reminderPermission(): Promise<NotificationPermission> {
  if (nativeAlarms()) return (await nativeAlarmPermission()).granted ? "granted" : "default";
  return notifySupported() ? Notification.permission : "denied";
}

export async function askNotifyPermission() {
  if (!notifySupported()) return "denied" as const;
  if (nativeAlarms()) {
    const granted = (await requestNativeAlarm()).granted;
    if (granted) window.dispatchEvent(new Event("saha-reminder-permission"));
    return granted ? "granted" as const : "denied" as const;
  }
  await unlockReminderAudio();
  const permission = await Notification.requestPermission();
  if (permission === "granted") window.dispatchEvent(new Event("saha-reminder-permission"));
  return permission;
}

/** Telefonu titret: uzun-kısa-uzun deseni */
function vibrate(pattern: number[] = [300, 100, 300, 100, 500]) {
  try {
    if ("vibrate" in navigator) navigator.vibrate(pattern);
  } catch { /* desteklenmiyor */ }
}

async function show(title: string, body: string, tag: string, urgent = false, path="/randevu") {
  try { if (localStorage.getItem("saha-reminders-enabled") === "false") return; } catch { return; }
  if (!notifySupported() || Notification.permission !== "granted") return;
  const opts: NotificationOptions & { vibrate?: number[] } = {
    body,
    tag,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: path },
    vibrate: urgent ? [400, 100, 400, 100, 600] : [200, 100, 200],
    requireInteraction: urgent, // acil bildirimlerde ekranda kalır
    silent: false,
  };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, opts);
      vibrate(opts.vibrate as number[]);
      return;
    }
    vibrate(opts.vibrate as number[]);
    const n = new Notification(title, opts);
    n.onclick = () => { window.focus(); navigateApp(path); };
  } catch { /* bildirim gösterilemedi */ }
}

/** Görev hatırlatmaları uygulama açıkken kontrol edilir. */
export function usePlanReminders(enabled:boolean) {
  const tasks=useRecords("plan_task",enabled);
  useEffect(()=>{
    if(!enabled || !tasks.data || !notifySupported()) return;
    const check=()=>{
      if(Notification.permission!=="granted") return;
      let count=0;
      for(const row of tasks.data??[]) {
        if(count>=MAX_REMINDER_NOTIFICATIONS_PER_TICK||row.payload.status==="Bitti") continue;
        const due=String(row.payload.due??"");
        const at=Date.parse(due+"T09:00:00"), now=Date.now();
        const key="plan:"+row.id+":"+due;
        if(!Number.isFinite(at)||now<at-86400000||now>at+86400000||seen(key)) continue;
        mark(key);count++;
        void show("Görev hatırlatması",String(row.payload.title??"Görev")+" · "+due,key,false,"/plan");
      }
    };
    check();const timer=window.setInterval(check,60000);
    return ()=>window.clearInterval(timer);
  },[enabled,tasks.data]);
}

const seen = (k: string) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
const mark = (k: string) => { try { localStorage.setItem(k, "1"); } catch { /* yok say */ } };

/** Uygulama açıkken (veya arka plandayken) 30 sn'de bir randevuları kontrol eder. */
export function useAppointmentReminders(enabled: boolean, onOpen: () => void) {
  const qc = useQueryClient();
  const [allowed, setAllowed] = useState(remindersEnabled);
  const [permissionVersion, setPermissionVersion] = useState(0);
  useEffect(() => {
    const update = () => setAllowed(remindersEnabled());
    window.addEventListener("saha-reminder-settings", update);
    const permission = () => setPermissionVersion((value) => value + 1);
    window.addEventListener("saha-reminder-permission", permission);
    const refresh = () => { void qc.invalidateQueries({ queryKey: ["reminder-appointments"] }); };
    window.addEventListener("saha-synced", refresh);
    return () => { window.removeEventListener("saha-reminder-settings", update); window.removeEventListener("saha-reminder-permission", permission); window.removeEventListener("saha-synced", refresh); };
  }, [qc]);
  useEffect(() => {
    if (!allowed || nativeAlarms()) return;
    const unlock = () => { void unlockReminderAudio(); };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, [allowed]);
  const profile = useBusinessProfile();
  const today = todayISO();
  const tomorrow = shiftDate(today, nativeAlarms() ? 30 : 1);
  const recs = useQuery({
    queryKey: ["reminder-appointments", profile.activeProfileId, today],
    enabled: enabled && allowed && !profile.loading && (!profile.isUsta || Boolean(profile.activeProfileId)),
    staleTime: 30_000,
    queryFn: async () => {
      let query = supabase.from("work_records").select("id,payload")
        .eq("kind", "shopping").filter("payload->>_t", "eq", "appointment")
        .gte("payload->>date", today).lte("payload->>date", tomorrow)
        .order("created_at", { ascending: false }).limit(500);
      if (profile.isUsta && profile.activeProfileId) query = query.eq("profile_id", profile.activeProfileId);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as { id: string; payload: Payload }[];
    },
  });
  useEffect(() => {
    if (!nativeAlarms()) return;
    if (!enabled || !allowed) { void syncNativeAlarms([]).catch(() => {}); return; }
    if (!recs.data) return;
    const items = recs.data.filter((r) => r.payload.status === "Bekliyor" && !r.payload.archived)
      .map((r) => ({ id: r.id, at: apptStart(r.payload) })).filter((r) => Number.isFinite(r.at) && r.at > Date.now());
    void syncNativeAlarms(items).catch(() => {});
  }, [enabled, allowed, recs.data, permissionVersion]);
  useEffect(() => () => { if (nativeAlarms()) void syncNativeAlarms([]).catch(() => {}); }, []);
  useEffect(() => {
    if (!enabled || !allowed) return;
    const tick = () => {
      const now = Date.now();
      let shown = 0;
      for (const r of recs.data ?? []) {
        if (shown >= MAX_REMINDER_NOTIFICATIONS_PER_TICK) break;
        if (r.payload.status !== "Bekliyor" || r.payload.archived) continue;
        const start = apptStart(r.payload);
        if (!Number.isFinite(start) || now > start + 2 * 3600_000) continue;
        const lead = Number(r.payload.remind ?? 30) * 60_000;
        const name = String(r.payload.name);
        const at = String(r.payload.time ?? "");
        const stages: [string, boolean, string, string, boolean][] = [
          [`pre:${lead}`, lead > 0 && now >= start - lead && now < start, "⏰ Randevu Yaklaşıyor", `${name} · saat ${at}`, false],
          ["now", now >= start, "🔔 Randevu Zamanı Geldi!", `${name} · işi başlatabilirsiniz`, true],
        ];
        for (const [stage, due, title, body, urgent] of stages) {
          if (shown >= MAX_REMINDER_NOTIFICATIONS_PER_TICK) break;
          const key = `ap:${r.id}:${r.payload.date}${r.payload.time}:${stage}`;
          if (!due || seen(key)) continue;
          mark(key);
          shown += 1;
          if (!nativeAlarms()) {
            void show(title, body, key, urgent);
            if (urgent) playReminderAlarm();
          }
          vibrate(urgent ? [300, 100, 300, 100, 500] : [200, 100, 200]);
          toast(title, {
            description: `${name} · ${at}`,
            duration: urgent ? 20000 : 15000,
            action: { label: "Aç", onClick: onOpen },
            ...(urgent ? { cancel: { label: "Sesi durdur", onClick: stopReminderAlarm } } : {}),
          });
        }
      }
    };
    tick();
    const t = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [enabled, allowed, recs.data, onOpen]);
}

/** Taksit vadelerini uygulama açıkken kontrol eder; ayrıntılı bildirim merkezinde ayrıca listelenir. */
export function useDebtReminders(enabled: boolean, onOpen: () => void) {
  const today = todayISO();
  const overdueSince = shiftDate(today, -90);
  const dueThrough = shiftDate(today, 3);
  const installments = useQuery({
    queryKey: ["debt-reminder-installments", overdueSince, dueThrough], enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("debt_installments")
        .select("id,debt_id,installment_no,amount,paid_amount,due_on")
        .gte("due_on", overdueSince).lte("due_on", dueThrough).order("due_on").limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
  const debts = useQuery({
    queryKey: ["reminder-debt-records"], enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("debt_records").select("id,name,direction").limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
  const cardPlans = useQuery({
    queryKey: ["reminder-credit-card-records"], enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("credit_card_records").select("id,name,payload").eq("record_kind", "purchase").limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
  const paymentPromises = useQuery({
    queryKey: ["reminder-debt-payment-promises", overdueSince, today], enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("debt_payment_promises").select("id,debt_id,amount,paid_amount,promised_on,note,status").eq("status", "open").gte("promised_on", overdueSince).lte("promised_on", today).limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      const todayAt = new Date(`${today}T00:00:00`);
      let shown = 0;
      const names = new Map((debts.data ?? []).map((d) => [d.id, d]));
      for (const installment of installments.data ?? []) {
        if (shown >= MAX_REMINDER_NOTIFICATIONS_PER_TICK) break;
        const daysUntilDue = Math.round((new Date(`${installment.due_on}T00:00:00`).getTime() - todayAt.getTime()) / 86_400_000);
        if (daysUntilDue > 3 || Number(installment.amount) <= Number(installment.paid_amount)) continue;
        const reminderWindow = daysUntilDue < 0 ? `overdue:${installment.due_on}` : daysUntilDue === 0 ? "today" : `upcoming:${installment.due_on}`;
        const key = `debt-due:${installment.id}:${reminderWindow}`;
        if (seen(key)) continue;
        mark(key);
        shown += 1;
        const debt = names.get(installment.debt_id);
        const dueLabel = daysUntilDue < 0 ? `vadesi ${Math.abs(daysUntilDue)} gün geçti` : daysUntilDue === 0 ? "vadesi bugün" : `${daysUntilDue} gün içinde`;
        const detail = `${debt?.name ?? "Borç / alacak"} · ${debt?.direction === "payable" ? "ödenecek" : "tahsil edilecek"} · ${installment.installment_no}. taksit · ${dueLabel} · kalan ${formatTL(Number(installment.amount) - Number(installment.paid_amount))}`;
        const title = daysUntilDue < 0 ? "⏰ Geciken taksit" : daysUntilDue === 0 ? "🔔 Taksit vadesi bugün" : "📅 Taksit yaklaşıyor";
        void (async () => {
          if (notifySupported() && Notification.permission === "granted") {
            try {
              const options: NotificationOptions = { body: detail, tag: key, icon: "/icon-192.png", data: { url: "/borc" }, requireInteraction: true };
              const registration = await navigator.serviceWorker?.getRegistration();
              if (registration) await registration.showNotification(title, options);
              else new Notification(title, options).onclick = () => { window.focus(); navigateApp("/borc"); };
            } catch { /* bildirim izni veya platform desteği olmayabilir */ }
          }
        })();
        toast(title, { description: detail, duration: 20_000, action: { label: "Aç", onClick: onOpen } });
      }
      for (const promise of paymentPromises.data ?? []) {
        if (shown >= MAX_REMINDER_NOTIFICATIONS_PER_TICK) break;
        if (promise.promised_on > today) continue;
        const remaining = Math.max(0, Number(promise.amount) - Number(promise.paid_amount));
        if (remaining <= 0) continue;
        const key = `debt-promise-due:${promise.id}:${promise.promised_on}`;
        if (seen(key)) continue;
        mark(key);
        shown += 1;
        const debt = names.get(promise.debt_id);
        const late = promise.promised_on < today;
        const title = late ? "⏰ Ödeme sözü tarihi geçti" : "🔔 Ödeme sözü bugün";
        const detail = `${debt?.name ?? "Borç / alacak"} · ${debt?.direction === "payable" ? "ödenecek" : "tahsil edilecek"} · kalan ${formatTL(remaining)}${promise.note ? ` · ${promise.note}` : ""}`;
        void (async () => {
          if (notifySupported() && Notification.permission === "granted") {
            try {
              const options: NotificationOptions = { body: detail, tag: key, icon: "/icon-192.png", data: { url: "/borc" }, requireInteraction: true };
              const registration = await navigator.serviceWorker?.getRegistration();
              if (registration) await registration.showNotification(title, options);
              else new Notification(title, options).onclick = () => { window.focus(); navigateApp("/borc"); };
            } catch { /* bildirim izni veya platform desteği olmayabilir */ }
          }
        })();
        toast(title, { description: detail, duration: 20_000, action: { label: "Aç", onClick: onOpen } });
      }
      for (const plan of cardPlans.data ?? []) {
        if (shown >= MAX_REMINDER_NOTIFICATIONS_PER_TICK) break;
        const info = plan.payload as { bank?: string; last4?: string; schedule?: { no: number; due_on: string; total: number; paid: number }[] };
        for (const installment of info.schedule ?? []) {
          if (shown >= MAX_REMINDER_NOTIFICATIONS_PER_TICK) break;
          const amount = Number(installment.total) - Number(installment.paid);
          if (installment.due_on !== today || amount <= 0) continue;
          const key = `credit-card-due:${plan.id}:${installment.no}:${today}`;
          if (seen(key)) continue;
          mark(key);
          shown += 1;
          const title = "🔔 Kredi kartı taksiti bugün";
          const detail = `${plan.name} · ${info.bank ?? "Kart"} •••• ${info.last4 ?? "----"} · ${installment.no}. taksit · kalan ${formatTL(amount)}`;
          void (async () => {
            if (notifySupported() && Notification.permission === "granted") {
              try {
                const options: NotificationOptions = { body: detail, tag: key, icon: "/icon-192.png", data: { url: "/borc" }, requireInteraction: true };
                const registration = await navigator.serviceWorker?.getRegistration();
                if (registration) await registration.showNotification(title, options);
                else new Notification(title, options).onclick = () => { window.focus(); navigateApp("/borc"); };
              } catch { /* bildirim izni veya platform desteği olmayabilir */ }
            }
          })();
          toast(title, { description: detail, duration: 20_000, action: { label: "Aç", onClick: onOpen } });
        }
      }
    };
    tick();
    const timer = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [cardPlans.data, debts.data, enabled, installments.data, onOpen, paymentPromises.data]);
}

export function useUpcomingInstallments(enabled: boolean) {
  return useQuery({
    queryKey: ["debt-installments"], enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("debt_installments").select("id,debt_id,installment_no,amount,paid_amount,due_on");
      if (error) throw error;
      return data ?? [];
    },
  });
}
