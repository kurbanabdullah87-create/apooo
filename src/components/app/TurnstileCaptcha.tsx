import { useEffect, useRef, useState } from "react";
import { turnstileSiteKey } from "@/config/turnstile";

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: {
        sitekey: string;
        callback: (token: string) => void;
        "expired-callback": () => void;
        "error-callback": () => void;
        theme?: "auto" | "light" | "dark";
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
    const onError = () => reject(new Error("Turnstile script could not load"));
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
  const siteKey = turnstileSiteKey;
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!siteKey || !container.current) return;
    let disposed = false;
    let widgetId: string | undefined;
    void loadTurnstile().then(() => {
      if (disposed || !container.current || !window.turnstile) return;
      widgetId = window.turnstile.render(container.current, {
        sitekey: siteKey,
        theme: "auto",
        callback: (token) => { setFailed(false); onToken(token); },
        "expired-callback": () => onToken(""),
        "error-callback": () => { setFailed(true); onToken(""); },
      });
    }).catch(() => {
      if (!disposed) {
        scriptPromise = undefined;
        document.querySelector('script[data-turnstile="true"]')?.remove();
        setFailed(true);
        onToken("");
      }
    });
    return () => {
      disposed = true;
      onToken("");
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [siteKey, resetKey, retry, onToken]);

  if (!siteKey) return null;
  return <div>
    <div className="min-h-[66px]" aria-label="Güvenlik doğrulaması" ref={container} />
    {failed && <button type="button" className="text-sm text-primary underline" onClick={() => { setFailed(false); setRetry((value) => value + 1); }}>Doğrulamayı tekrar dene</button>}
  </div>;
}
