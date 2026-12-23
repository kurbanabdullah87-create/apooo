import { useEffect } from "react";
import { toast } from "sonner";
const storage = (user: string) => "saha-break:" + user;
export function scheduleBreak(user: string, minutes: number) {
  if (!user || !Number.isFinite(minutes) || minutes < 0 || minutes > 1440) return false;
  try {
    if (!minutes) localStorage.removeItem(storage(user));
    else localStorage.setItem(storage(user), String(Date.now() + minutes * 60000));
    window.dispatchEvent(new Event("saha-break-change"));
    return true;
  } catch {
    return false;
  }
}
export function useWorkBreak(user?: string) {
  useEffect(() => {
    if (!user) return;
    const key = storage(user);
    let timer: number | undefined;
    function check() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      let due = 0;
      try {
        due = Number(localStorage.getItem(key));
      } catch {
        return;
      }
      if (!Number.isFinite(due) || due <= 0) return;
      const left = due - Date.now();
      if (left > 0) {
        timer = window.setTimeout(check, Math.min(left, 86400000));
        return;
      }
      localStorage.removeItem(key);
      toast("Mola zamanı · Çalışma duruşunu kontrol et", {
        id: key,
        duration: 30000,
        action: {
          label: "10 dk ertele",
          onClick: () => {
            scheduleBreak(user!, 10);
          },
        },
      });
    }
    check();
    window.addEventListener("storage", check);
    window.addEventListener("saha-break-change", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      toast.dismiss(key);
      window.removeEventListener("storage", check);
      window.removeEventListener("saha-break-change", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [user]);
}
