import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PwaUpdateButton() {
  const [worker, setWorker] = useState<ServiceWorker | null>(null);
  const [updating, setUpdating] = useState(false);
  const updatingRef = useRef(false);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    if (!("serviceWorker" in navigator)) return;
    let registration: ServiceWorkerRegistration | undefined;
    let active = true;
    const currentController = navigator.serviceWorker.controller;
    const syncWaiting = () => {
      if (!active || !registration) return;
      setWorker(registration.waiting && navigator.serviceWorker.controller ? registration.waiting : null);
    };
    const onUpdateFound = () => registration?.installing?.addEventListener("statechange", syncWaiting);
    const onControllerChange = () => {
      // A newly activated worker takes control without reloading existing tabs.
      // Refresh controlled tabs so they stop running an older, incompatible bundle.
      if (updatingRef.current || currentController) window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    void navigator.serviceWorker.ready.then((ready) => {
      if (!active) return;
      registration = ready;
      syncWaiting();
      registration.addEventListener("updatefound", onUpdateFound);
      void registration.update().catch(() => {});
    }).catch(() => {});
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void registration?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);
    const poll = window.setInterval(() => void registration?.update().catch(() => {}), 10 * 60 * 1000);
    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      registration?.removeEventListener("updatefound", onUpdateFound);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.clearInterval(poll);
    };
  }, []);

  if (Capacitor.isNativePlatform()) return null;

  if (!worker) return null;
  return <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[120] flex justify-center px-3">
    <Button type="button" className="pointer-events-auto h-11 rounded-full border border-white/15 px-5 shadow-xl shadow-black/30" disabled={updating} onClick={() => {
      updatingRef.current = true;
      setUpdating(true);
      worker.postMessage({ type: "SKIP_WAITING" });
      window.setTimeout(() => window.location.reload(), 5000);
    }}>
      <RefreshCw className={`mr-2 size-4 ${updating ? "animate-spin" : ""}`}/>{updating ? "Uygulama güncelleniyor…" : "Yeni sürüm var · Güncelle"}
    </Button>
  </div>;
}
