import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { APP_NAME } from "@/config/app";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Component, useEffect, type ErrorInfo, type ReactNode } from "react";
import { ArrowLeft, Compass, House } from "lucide-react";

import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { PwaUpdateButton } from "@/components/app/PwaUpdateButton";
import { supabase } from "@/integrations/supabase/client";
import { initializeOffline } from "@/lib/pwa";
import { clearQueriesForIdentityChange } from "@/lib/auth-cache";
import { markUserActivity } from "@/lib/auth-activity";
import { clearClientStorage } from "@/lib/security/appGuard";
import { LanguageProvider } from "@/lib/language";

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
        <button
          onClick={() => {
            router.invalidate();
            window.location.reload();
          }}
          className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Sayfayı Sıfırla
        </button>
      </div>
    </div>
  );
}

class RuntimeErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  override state: { error: unknown } = { error: null };

  private handleRuntimeError = (event: ErrorEvent) => {
    if (event.error) console.error("Uygulama çalışma zamanı hatası:", event.error);
  };

  private handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    console.error("Uygulamada tamamlanmamış işlem:", event.reason);
  };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Uygulama çalışma zamanı hatası:", error, info.componentStack);
  }

  override componentDidMount() {
    window.addEventListener("error", this.handleRuntimeError);
    window.addEventListener("unhandledrejection", this.handleUnhandledRejection);
  }

  override componentWillUnmount() {
    window.removeEventListener("error", this.handleRuntimeError);
    window.removeEventListener("unhandledrejection", this.handleUnhandledRejection);
  }

  override render() {
    if (this.state.error) {
      const error = this.state.error;
      return <main className="flex min-h-dvh items-center justify-center bg-background px-4 text-foreground"><section className="w-full max-w-2xl space-y-4 rounded-2xl border bg-card p-6"><h1 className="text-xl font-semibold">Uygulama hatası</h1><pre role="alert" className="max-h-[50dvh] overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted p-3 text-xs">{error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ""}` : String(error)}</pre><button type="button" className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground" onClick={() => window.location.reload()}>Sayfayı Sıfırla</button></section></main>;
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

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const routeHref = useRouterState({ select: (state) => state.location.href });

  useEffect(() => {
    try {
      document.documentElement.dataset.fieldMode = localStorage.getItem("saha-field-mode") === "sunlight" ? "sunlight" : "standard";
    } catch { /* Device storage can be disabled. */ }
    void initializeOffline();
    let currentUserId: string | null | undefined;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") {
        currentUserId = session?.user.id ?? null;
        return;
      }
      const nextUserId = session?.user.id ?? null;
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED" && event !== "TOKEN_REFRESHED") return;
      if (event === "SIGNED_IN" && nextUserId) markUserActivity(nextUserId);
      if (event === "SIGNED_OUT") clearClientStorage();
      clearQueriesForIdentityChange(queryClient, currentUserId, nextUserId, event);
      currentUserId = nextUserId;
      router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  useEffect(() => {
    history.pushState({ sahaBackTrap: true }, "", window.location.href);
    const onBack = () => {
      if (!document.querySelector('[role="dialog"][data-state="open"], [data-vaul-drawer][data-state="open"]')) return;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      history.pushState({ sahaBackTrap: true }, "", window.location.href);
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, [routeHref]);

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
