import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { APP_NAME } from "@/config/app";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Component, useEffect, type ErrorInfo, type ReactNode } from "react";
import { useThemeSchedule } from "@/components/app/ThemeSchedule";
import { ArrowLeft, Compass, House } from "lucide-react";

import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { PwaUpdateButton } from "@/components/app/PwaUpdateButton";
import { supabase } from "@/integrations/supabase/client";
import { initializeOffline } from "@/lib/pwa";
import { clearQueriesForIdentityChange, shouldRefreshRouterAfterAuthChange } from "@/lib/auth-cache";
import { markUserActivity } from "@/lib/auth-activity";
import { clearClientStorage } from "@/lib/security/appGuard";
import { LanguageProvider } from "@/lib/language";
import { shouldReloadAfterChunkFailure } from "@/lib/chunk-recovery";

function saveAuthTrace(event: string, hasUser: boolean) {
  try {
    const previous = JSON.parse(localStorage.getItem("saha-auth-trace") ?? "[]") as Array<{ event: string; user: boolean; time: string }>;
    const trace = [...previous.slice(-29), { event, user: hasUser, time: new Date().toISOString() }];
    localStorage.setItem("saha-auth-trace", JSON.stringify(trace));
    window.dispatchEvent(new Event("saha-auth-trace-updated"));
  } catch { /* Diagnostics are optional when device storage is unavailable. */ }
}

type CrashRecord = {
  kind: string;
  message: string;
  stack: string;
  date: string;
  location: string;
  events: Array<{ kind: string; message: string; stack: string; date: string; location: string }>;
};

function recordCrash(kind: string, error: unknown, stack = "") {
  try {
    const structured = error && typeof error === "object" ? error as { name?: unknown; message?: unknown; stack?: unknown } : undefined;
    const message = error instanceof Error ? `${error.name}: ${error.message}` : typeof structured?.message === "string" ? structured.message : String(error);
    const detailStack = error instanceof Error ? error.stack ?? stack : typeof structured?.stack === "string" ? structured.stack : stack;
    const entry = { kind, message, stack: detailStack, date: new Date().toISOString(), location: window.location.href };
    let events: CrashRecord["events"] = [];
    try {
      const old = JSON.parse(localStorage.getItem("saha-last-crash") ?? "null") as CrashRecord | null;
      if (Array.isArray(old?.events)) events = old.events;
    } catch { /* Ignore a malformed or blocked prior diagnostic. */ }
    const record: CrashRecord = { ...entry, events: [...events, entry].slice(-20) };
    localStorage.setItem("saha-last-crash", JSON.stringify(record));
  } catch { /* Diagnostics must never interrupt rendering. */ }
}

function readCrashRecord() {
  try { return localStorage.getItem("saha-last-crash"); }
  catch { return null; }
}

function NotFoundComponent() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-4 py-12 text-foreground">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.15),transparent_55%)]" />
      <div className="relative w-full max-w-xl rounded-[2rem] border bg-card/90 p-7 text-center shadow-2xl shadow-black/20 sm:p-12">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Compass className="size-7" /></span>
        <p className="mt-6 font-display text-7xl font-bold tracking-tight text-primary">404</p>
        <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">Bu sayfayı bulamadık</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-muted-foreground">Adres değişmiş veya bağlantı hatalı olabilir. Ana sayfaya dönebilir ya da uygulamaya giriş yapabilirsin.</p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"><House className="size-4" />Ana sayfa</Link>
          <Link to="/auth" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold transition hover:bg-secondary"><ArrowLeft className="size-4" />Giriş yap</Link>
        </div>
      </div>
    </main>
  );
}

function ErrorComponent({ error }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-foreground">Sayfa yüklenemedi</h1>
        <pre role="alert" className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted p-3 text-left text-xs text-muted-foreground">{error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ""}` : String(error)}</pre>
        {readCrashRecord() && <details className="text-left"><summary className="cursor-pointer text-sm">Son hata ve performans kaydı</summary><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted p-3 text-[10px]">{readCrashRecord()}</pre></details>}
        <button type="button"
          onClick={() => {
            router.invalidate();
            window.location.reload();
          }}
          className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Yeniden dene
        </button>
      </div>
    </div>
  );
}

export class RuntimeErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  override state: { error: unknown } = { error: null };

  private handleRuntimeError = (event: ErrorEvent) => {
    recordCrash("error", event.error ?? event.message, event.error?.stack ?? "");
    if (event.error) console.error("Uygulama çalışma zamanı hatası:", event.error);
    if (shouldReloadAfterChunkFailure(`${event.message} ${event.error?.message ?? ""}`)) window.location.reload();
  };

  private handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    recordCrash("unhandledrejection", event.reason);
    console.error("Uygulamada tamamlanmamış işlem:", event.reason);
    if (shouldReloadAfterChunkFailure(event.reason)) window.location.reload();
  };

  private performanceObserver: PerformanceObserver | undefined;

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    recordCrash("react-boundary", error, info.componentStack ?? "");
    console.error("Uygulama çalışma zamanı hatası:", error, info.componentStack);
  }

  override componentDidMount() {
    window.addEventListener("error", this.handleRuntimeError);
    window.addEventListener("unhandledrejection", this.handleUnhandledRejection);
    if (typeof PerformanceObserver !== "undefined") {
      try {
        this.performanceObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.duration <= 200) continue;
            recordCrash("longtask", { message: `${entry.duration.toFixed(1)}ms ${entry.name}`, stack: `startTime=${entry.startTime.toFixed(1)}ms` });
          }
        });
        this.performanceObserver.observe({ entryTypes: ["longtask"] });
      } catch { this.performanceObserver = undefined; }
    }
  }

  override componentWillUnmount() {
    window.removeEventListener("error", this.handleRuntimeError);
    window.removeEventListener("unhandledrejection", this.handleUnhandledRejection);
    this.performanceObserver?.disconnect();
  }

  override render() {
    if (this.state.error) {
      const error = this.state.error;
      return <main className="flex min-h-dvh items-center justify-center bg-background px-4 text-foreground"><section className="w-full max-w-2xl space-y-4 rounded-2xl border bg-card p-6"><h1 className="text-xl font-semibold">Uygulama hatası</h1><pre role="alert" className="max-h-[30dvh] overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted p-3 text-xs">{error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ""}` : String(error)}</pre>{readCrashRecord() && <details><summary className="cursor-pointer text-sm font-medium">Son hata ve performans kaydı</summary><pre className="mt-2 max-h-[25dvh] overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted p-3 text-[10px]">{readCrashRecord()}</pre></details>}<button type="button" className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground" onClick={() => window.location.reload()}>Yeniden dene</button></section></main>;
    }
    return this.props.children;
  }
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: `${APP_NAME} — İş ve finans yönetimi` },
      { name: "description", content: `İşlerinizi, ekibinizi, yevmiyeleri ve finans kayıtlarınızı ${APP_NAME} ile tek yerde yönetin.` },
      { name: "google-site-verification", content: "3w2g6b0ygNJJ2_LvRGSLAWwnZt_h2XWU2nt3pEVm7Io" },
      { name: "theme-color", content: "#0c1d20" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: APP_NAME },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/brand-mark-v3.svg", type: "image/svg+xml" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icon-192.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

/**
 * The app is a client-only SPA mounted with createRoot(#root) (see native-main.tsx).
 * Never render <html>, <head> or <body> here: React 19 treats them as singletons, and
 * when they live inside a createRoot container React's document-level event dispatch
 * (used for `selectionchange`, i.e. every focused text input) loops forever and
 * freezes the tab. <html lang/class> already comes from index.html.
 */
function RootShell({ children }: { children: ReactNode }) {
  return (
    <>
      <HeadContent />
      {children}
    </>
  );
}

function RootComponent() {
  useThemeSchedule();
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const withoutComponents = typeof window === "undefined" ? [] : (new URLSearchParams(window.location.search).get("without") ?? "").split(",");
  const minimalShell = withoutComponents.includes("MinimalShell");

  useEffect(() => {
    try {
      document.documentElement.dataset.fieldMode = localStorage.getItem("saha-field-mode") === "sunlight" ? "sunlight" : "standard";
    } catch { /* Device storage can be disabled. */ }
    void initializeOffline();
    let currentUserId: string | null | undefined;
    let invalidateTimer = 0;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      saveAuthTrace(event, Boolean(session?.user));
      if (event === "INITIAL_SESSION") {
        currentUserId = session?.user.id ?? null;
        return;
      }
      const nextUserId = session?.user.id ?? null;
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED" && event !== "TOKEN_REFRESHED") return;
      if (event === "SIGNED_IN" && nextUserId) markUserActivity(nextUserId);
      if (event === "SIGNED_OUT") clearClientStorage();
      const identityChanged = currentUserId !== nextUserId;
      if (!identityChanged && event !== "SIGNED_OUT") return;
      clearQueriesForIdentityChange(queryClient, currentUserId, nextUserId, event);
      currentUserId = nextUserId;
      const pathname = router.state.location.pathname;
      if (event === "SIGNED_IN" && pathname === "/auth/callback") return;
      if (event === "SIGNED_IN" && nextUserId && !pathname.startsWith("/auth")) return;
      if (!shouldRefreshRouterAfterAuthChange(event, identityChanged, pathname)) return;
      window.clearTimeout(invalidateTimer);
      invalidateTimer = window.setTimeout(() => {
        void router.invalidate();
        if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
      }, 300);
    });
    return () => { window.clearTimeout(invalidateTimer); data.subscription.unsubscribe(); };
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {minimalShell || withoutComponents.includes("LanguageProvider") ? <>
        <RuntimeErrorBoundary><Outlet /></RuntimeErrorBoundary>
        {!minimalShell && <PwaUpdateButton />}
        <Toaster position="top-center" theme="dark" richColors visibleToasts={1} expand={false} />
      </> : <LanguageProvider>
        <RuntimeErrorBoundary><Outlet /></RuntimeErrorBoundary>
        {!withoutComponents.includes("PwaUpdateButton") && <PwaUpdateButton />}
        <Toaster position="top-center" theme="dark" richColors visibleToasts={1} expand={false} />
      </LanguageProvider>}
    </QueryClientProvider>
  );
}
