import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { APP_NAME } from "@/config/app";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
} from "@tanstack/react-router";
import { Component, useEffect, type ErrorInfo, type ReactNode } from "react";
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
import { claimChunkReload, isChunkLoadError } from "@/lib/chunk-recovery";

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

function RecoveryScreen({ retry }: { retry: () => void }) {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 20, background: "#101923", color: "#f1f5f9", fontFamily: "system-ui, sans-serif", boxSizing: "border-box" }}>
      <section role="alert" style={{ width: "100%", maxWidth: 400, boxSizing: "border-box", padding: 24, border: "1px solid #334155", borderRadius: 18, background: "#192532" }}>
        <h1 style={{ margin: "0 0 12px", fontSize: 22, color: "#f1f5f9" }}>Sayfa açılamadı</h1>
        <p style={{ margin: "0 0 20px", lineHeight: 1.5, color: "#cbd5e1" }}>Bağlantınızı kontrol edip sayfayı yeniden açabilirsiniz. Kayıtlı verileriniz bu işlemle silinmez.</p>
        <button type="button" onClick={retry} style={{ minHeight: 48, width: "100%", border: 0, borderRadius: 12, background: "#4bc9ad", color: "#09221c", font: "600 16px system-ui, sans-serif", cursor: "pointer" }}>Yeniden dene</button>
      </section>
    </main>
  );
}

function ErrorComponent() {
  const router = useRouter();
  return <RecoveryScreen retry={() => { void router.invalidate(); window.location.reload(); }} />;
}

export class RuntimeErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  override state: { error: unknown } = { error: null };

  private recoverChunk = () => {
    if (claimChunkReload()) {
      window.location.reload();
      return;
    }
    this.setState({ error: new Error("Uygulama dosyaları yüklenemedi. Yeniden deneyin.") });
  };

  private handlePreloadError = (event: Event) => {
    event.preventDefault();
    this.recoverChunk();
  };

  private handleRuntimeError = (event: ErrorEvent) => {
    if (import.meta.env.DEV && event.error) console.error("Uygulama çalışma zamanı hatası:", event.error);
    if (isChunkLoadError(`${event.message} ${event.error?.message ?? ""}`)) this.recoverChunk();
  };

  private handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    if (import.meta.env.DEV) console.error("Uygulamada tamamlanmamış işlem:", event.reason);
    if (isChunkLoadError(event.reason)) this.recoverChunk();
  };


  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error("Uygulama çalışma zamanı hatası:", error, info.componentStack);
    if (isChunkLoadError(error)) this.recoverChunk();
  }

  override componentDidMount() {
    window.addEventListener("vite:preloadError", this.handlePreloadError);
    window.addEventListener("error", this.handleRuntimeError);
    window.addEventListener("unhandledrejection", this.handleUnhandledRejection);
  }

  override componentWillUnmount() {
    window.removeEventListener("vite:preloadError", this.handlePreloadError);
    window.removeEventListener("error", this.handleRuntimeError);
    window.removeEventListener("unhandledrejection", this.handleUnhandledRejection);
  }

  override render() {
    if (this.state.error) {
      return <RecoveryScreen retry={() => window.location.reload()} />;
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
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    window.dispatchEvent(new Event("saha-app-ready"));
    try {
      document.documentElement.dataset.fieldMode = localStorage.getItem("saha-field-mode") === "sunlight" ? "sunlight" : "standard";
    } catch { /* Device storage can be disabled. */ }
    void initializeOffline();
    let currentUserId: string | null | undefined;
    let invalidateTimer = 0;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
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
      <LanguageProvider>
        <RuntimeErrorBoundary><Outlet /></RuntimeErrorBoundary>
        <PwaUpdateButton />
        <Toaster position="top-center" theme="dark" richColors />
      </LanguageProvider>
    </QueryClientProvider>
  );
}
