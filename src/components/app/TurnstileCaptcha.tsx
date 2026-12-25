import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: {
        sitekey: string;
        callback: (token: string) => void;
        "expired-callback": () => void;
        "error-callback": () => void;
        theme?: "auto" | "light" | "dark";
        size?: "normal" | "compact" | "flexible";
      }) => string;
      remove: (widgetId: string) => void;
    };
  }
}

let scriptPromise: Promise<void> | undefined;

function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-turnstile="true"]');
    const script = existing ?? document.createElement("script");
    const onLoad = () => window.turnstile ? resolve(undefined) : reject(new Error("Turnstile did not initialize"));
    const onError = () => { script.remove(); reject(new Error("Turnstile script could not load")); };
    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    if (!existing) {
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.dataset.turnstile = "true";
      document.head.append(script);
    }
  }).catch((error: unknown) => {
    scriptPromise = undefined;
    throw error;
  });
  return scriptPromise!;
}

export function TurnstileCaptcha({ onToken, resetKey }: { onToken: (token: string) => void; resetKey: number }) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();
  const nativePlatform = Capacitor.isNativePlatform();
  const localOrigin = typeof window !== "undefined" && ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);

  useEffect(() => {
    if (!siteKey || nativePlatform || localOrigin || !container.current) return;
    let disposed = false;
    let widgetId: string | undefined;
    setFailed(false);
    void loadTurnstile().then(() => {
      if (disposed || !container.current || !window.turnstile) return;
      widgetId = window.turnstile.render(container.current, {
        sitekey: siteKey,
        theme: "auto",
        size: container.current.getBoundingClientRect().width < 320 ? "compact" : "flexible",
        callback: (token) => onToken(token),
        "expired-callback": () => onToken(""),
        "error-callback": () => { onToken(""); if (!disposed) setFailed(true); },
      });
    }).catch(() => { if (!disposed) { onToken(""); setFailed(true); } });
    return () => {
      disposed = true;
      onToken("");
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [siteKey, nativePlatform, localOrigin, resetKey, retry, onToken]);

  if (!siteKey || nativePlatform || localOrigin) return null;
  return <div>
    <div className="min-h-[66px]" aria-label="Güvenlik doğrulaması" ref={container} />
    {failed && <div role="alert" className="mt-2 text-sm text-muted-foreground">
      Güvenlik doğrulaması yüklenemedi.
      <button type="button" className="ml-2 font-semibold text-primary underline" onClick={() => setRetry((value) => value + 1)}>Yeniden dene</button>
    </div>}
  </div>;
}
