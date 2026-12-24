import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { recordAuthBounce } from "@/lib/auth-bounce";
import { AppShell } from "@/components/app/AppShell";
import { BusinessProfileProvider } from "@/lib/work-profiles";
import { useMe } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated")({
  pendingMs: 1000,
  pendingMinMs: 0,
  ssr: false,
  beforeLoad: async () => {
    const user = await getAuthenticatedUserWithin();
    if (!user) {
      recordAuthBounce();
      throw redirect({ to: "/auth" });
    }
  },
  component: AuthenticatedApp,
});

function AuthenticatedApp() {
  const minimalShell = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("without")?.split(",").includes("MinimalShell");
  return minimalShell ? <MinimalDiagnosticShell /> : <BusinessProfileProvider><UsageTracker /><AppShell /></BusinessProfileProvider>;
}

/** An intentionally isolated live diagnostic: no app hooks, providers, overlays, or data queries. */
function MinimalDiagnosticShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [clicks, setClicks] = useState(0);
  const [trace, setTrace] = useState("");
  return <main style={{ minHeight: "100dvh", padding: 24, background: "#07110f", color: "#e7fff7", fontFamily: "sans-serif" }}>
    <h1>TanStack Router canlı tanı kabuğu</h1>
    <p>Bu görünüm uygulama kabuğu, sağlayıcılar, sorgular, açılır pencereler ve servis çalışanını kullanmaz.</p>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
      <button type="button" onClick={() => setClicks((value) => value + 1)}>Durum düğmesi · {clicks}</button>
      <button type="button" onClick={() => setMenuOpen((value) => !value)}>Menüyü {menuOpen ? "kapat" : "aç"}</button>
      <button type="button" onClick={() => window.location.assign("/isler")}>İşler rotasına git</button>
      <button type="button" onClick={() => window.location.assign("/cari")}>Cari rotasına git</button>
      <button type="button" onClick={() => window.location.assign("/ayarlar")}>Ayarlar rotasına git</button>
      <button type="button" onClick={() => window.setTimeout(() => setTrace(localStorage.getItem("saha-last-crash") ?? "Kayıt yok"), 0)}>Son tıklama kaydını oku</button>
    </div>
    {menuOpen && <div role="menu" style={{ marginTop: 16, padding: 16, border: "1px solid #4fd1b5" }}>Menü açıldı. <button type="button" onClick={() => setMenuOpen(false)}>Kapat</button></div>}
    <nav style={{ display: "flex", gap: 16, marginTop: 24 }}><a href="/panel">Panel</a><a href="/isler">İşler</a><a href="/cari">Cari</a><a href="/ayarlar">Ayarlar</a></nav>
    {trace && <pre style={{ marginTop: 24, maxHeight: 360, overflow: "auto", whiteSpace: "pre-wrap" }}>{trace}</pre>}
  </main>;
}

const usageModules = new Set(["panel", "isler", "cari", "yevmiye", "ekipman", "doviz", "banka", "randevu", "rapor", "ayarlar", "giderler", "alim", "borc", "puantaj", "hava", "hesaplayici"]);
function UsageTracker() {
  const me = useMe();
  const pathname = useLocation({ select: (location) => location.pathname });
  const sessionRecorded = useRef<string | null>(null);
  const lastPages = useRef(new Map<string, number>());
  useEffect(() => {
    const userId = me.data?.id;
    if (!userId) return;
    if (sessionRecorded.current !== userId) {
      sessionRecorded.current = userId;
      void supabase.rpc("record_app_usage", { _event_type: "session_start", _module: "app" });
    }
    const segment = pathname.split("/").filter(Boolean)[0] ?? "panel";
    const module = usageModules.has(segment) ? segment : "other";
    const key = userId + ":" + module;
    const now = Date.now();
    if (now - (lastPages.current.get(key) ?? -Infinity) < 60_000) return;
    lastPages.current.set(key, now);
    void supabase.rpc("record_app_usage", { _event_type: "page_view", _module: module });
  }, [me.data?.id, pathname]);
  return null;
}
