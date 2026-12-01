import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { LayoutDashboard, Users, Receipt, Settings, Plus, Search, Loader2, ArrowDown, HardHat, CalendarDays, Wrench, CalendarClock, Cloud, CloudUpload, Landmark, Coins, HandCoins, Building2, Award, MoreHorizontal, Menu, Calculator, ShoppingCart, ClipboardList, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { DeviceLock } from "./DeviceLock";
import { useEffect } from "react";
import { flushQueue, pendingCount } from "@/lib/offline";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptic";
import { useMe } from "@/hooks/use-me";
import { clearClientStorage, userCacheKey } from "@/lib/security/appGuard";
import { GlobalSearch } from "./GlobalSearch";
import { QuickAdd } from "./QuickAdd";
import { useAppointmentReminders, useDebtReminders } from "@/lib/reminders";
import { NotificationCenter } from "@/components/app/NotificationCenter";
import { supabase } from "@/integrations/supabase/client";
import { VoiceCommandButton } from "@/components/app/VoiceCommandButton";
import { useRecords } from "@/lib/work";
import { useCustomers } from "@/lib/data";
import { toast } from "sonner";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { defaultBrandMark, useAppBranding } from "@/lib/app-branding";
import { readUserActivity, markUserActivity } from "@/lib/auth-activity";
import { getRememberMe } from "@/integrations/supabase/rememberedAuthStorage";
import { useLanguage } from "@/lib/language";

const NAV = [
  { to: "/isler", label: "İşler", icon: HardHat },
  { to: "/cari", label: "Cari", icon: Users },
  { to: "/yevmiye", label: "Yevmiye", icon: CalendarDays },
  { to: "/ekipman", label: "Ekipman", icon: Wrench },
  { to: "/doviz", label: "Döviz", icon: Coins },
  { to: "/panel", label: "Panel", icon: LayoutDashboard },
] as const;

const MOBILE_NAV_OPTIONS = [
  { to: "/panel", label: "Panel", icon: LayoutDashboard }, { to: "/isler", label: "İşler", icon: HardHat },
  { to: "/cari", label: "Cari", icon: Users }, { to: "/yevmiye", label: "Yevmiye", icon: CalendarDays },
  { to: "/ekipman", label: "Ekipman", icon: Wrench }, { to: "/doviz", label: "Döviz", icon: Coins },
  { to: "/randevu", label: "Randevular", icon: CalendarClock }, { to: "/rapor", label: "Rapor", icon: ClipboardList },
  { to: "/banka", label: "Banka", icon: Landmark }, { to: "/giderler", label: "Giderler", icon: Receipt },
  { to: "/hava", label: "Hava", icon: Cloud }, { to: "/borc", label: "Borç", icon: HandCoins },
  { to: "/ayarlar", label: "Ayarlar", icon: Settings },
  { to: "/alim", label: "Alım & stok", icon: ShoppingCart }, { to: "/puantaj", label: "Puantaj", icon: ClipboardList },
  { to: "/hesaplayici", label: "Maliyet", icon: Calculator },
  { to: "/premium", label: "Premium", icon: Award },
] as const;
type MobileNavPath = typeof MOBILE_NAV_OPTIONS[number]["to"];
type ToolbarPosition = "top" | "bottom" | "left" | "right";
const DEFAULT_MOBILE_NAV: MobileNavPath[] = ["/panel", "/isler", "/cari", "/yevmiye", "/ekipman"];
function readMobileNav(): MobileNavPath[] {
  try {
    const saved = localStorage.getItem("saha-mobile-nav")?.split("|") ?? [];
    const valid = saved.filter((path): path is MobileNavPath => MOBILE_NAV_OPTIONS.some((item) => item.to === path));
    return valid.length === 5 ? valid : [...DEFAULT_MOBILE_NAV];
  } catch { return [...DEFAULT_MOBILE_NAV]; }
}

const ROUTE_FEATURES: Record<string, string> = {
  "/panel": "panel", "/isler": "isler", "/cari": "cari", "/yevmiye": "yevmiye",
  "/giderler": "giderler", "/ayarlar": "ayarlar", "/banka": "banka", "/borc": "taksitler",
  "/randevu": "randevu", "/ekipman": "ekipman", "/doviz": "doviz", "/rapor": "rapor",
  "/alim": "alim", "/puantaj": "puantaj", "/hava": "hava", "/hesaplayici": "hesaplayici",
};
const ROUTE_MODULES: Record<string, string> = {
  "/panel": "panel", "/isler": "isler", "/cari": "cari", "/yevmiye": "yevmiye",
  "/giderler": "giderler", "/ayarlar": "ayarlar", "/banka": "banka", "/borc": "borc",
  "/randevu": "randevu", "/ekipman": "ekipman", "/doviz": "doviz", "/rapor": "rapor",
  "/alim": "alim", "/puantaj": "puantaj", "/hava": "hava", "/hesaplayici": "hesaplayici",
  "/premium": "premium",
};
const featureForPath = (path: string) => Object.entries(ROUTE_FEATURES).find(([route]) => path === route || path.startsWith(`${route}/`))?.[1];
const moduleForPath = (path: string) => Object.entries(ROUTE_MODULES).find(([route]) => path === route || path.startsWith(`${route}/`))?.[1];

export function AppShell() {
  const { t } = useLanguage();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const me = useMe();
  const appBranding = useAppBranding();
  const appLogo = appBranding.data || defaultBrandMark;
  const accessProbe = useQuery({
    queryKey: ["access-sync", me.data?.id],
    enabled: Boolean(me.data?.id),
    staleTime: 0,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const [{ data: access, error: accessError }, { data: modules, error: modulesError }] = await Promise.all([
        supabase.rpc("get_current_access"),
        supabase.rpc("get_current_module_access"),
      ]);
      if (accessError) throw accessError;
      if (modulesError) throw modulesError;
      return { access: access?.[0], modules: (modules ?? {}) as Record<string, boolean> };
    },
  });
  const businessProfile = useBusinessProfile();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [queuedWrites, setQueuedWrites] = useState(0);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [searchSeed, setSearchSeed] = useState("");
  const [showOpenJobs, setShowOpenJobs] = useState(false);
  const [embeddedApp] = useState(() => {
    try {
      const requested = new URLSearchParams(window.location.search).get("embedded") === "1";
      if (requested) sessionStorage.setItem("saha-embedded-app", "1");
      return requested || sessionStorage.getItem("saha-embedded-app") === "1";
    } catch { return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("embedded") === "1"; }
  });
  const [privacyMode, setPrivacyMode] = useState(() => {
    try { return sessionStorage.getItem("saha-privacy-mode") === "true"; } catch { return false; }
  });
  const startY = useRef<number | null>(null);
  const edgeStartX = useRef<number | null>(null);
  const jobs = useRecords("job");
  const settings = useRecords("settings");
  const [mobileNav, setMobileNav] = useState<MobileNavPath[]>(readMobileNav);
  const [toolbarPosition, setToolbarPosition] = useState<ToolbarPosition>(() => {
    try { const value = localStorage.getItem("saha-toolbar-position"); return value === "bottom" || value === "left" || value === "right" ? value : "top"; } catch { return "top"; }
  });
  const [mobileQuickAdd, setMobileQuickAdd] = useState(() => { try { return localStorage.getItem("saha-mobile-quick-add") !== "false"; } catch { return true; } });
  const customers = useCustomers();
  const openToday = (jobs.data ?? []).filter((job) => job.payload.date === new Date().toLocaleDateString("sv-SE") && job.payload.status !== "Tamamlandı" && job.payload.status !== "İptal");
  const activeJob = (jobs.data ?? []).filter((job) => Boolean(job.payload.started_at) && job.payload.status !== "Tamamlandı").sort((a, b) => String(b.payload.started_at).localeCompare(String(a.payload.started_at)))[0];
  const activeJobId = activeJob?.id;
  const activeJobStartedAt = String(activeJob?.payload.started_at ?? "");

  useEffect(() => {
    const preference = settings.data?.find((row) => row.payload.key === "navigation-preferences")?.payload;
    if (typeof preference?.mobile_nav === "string") {
      const valid = preference.mobile_nav.split("|").filter((path): path is MobileNavPath => MOBILE_NAV_OPTIONS.some((item) => item.to === path));
      if (valid.length === 5) { setMobileNav(valid); try { localStorage.setItem("saha-mobile-nav", valid.join("|")); } catch { /* Device cache is optional. */ } }
    }
    if (typeof preference?.quick_add_visible === "boolean") {
      setMobileQuickAdd(preference.quick_add_visible);
      try { localStorage.setItem("saha-mobile-quick-add", String(preference.quick_add_visible)); } catch { /* Device cache is optional. */ }
    }
    if (preference?.toolbar_position === "top" || preference?.toolbar_position === "bottom" || preference?.toolbar_position === "left" || preference?.toolbar_position === "right") {
      setToolbarPosition(preference.toolbar_position);
      try { localStorage.setItem("saha-toolbar-position", preference.toolbar_position); } catch { /* Device cache is optional. */ }
    }
  }, [settings.data]);

  useEffect(() => {
    const update = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.privacyMode = String(privacyMode);
    try { sessionStorage.setItem("saha-privacy-mode", String(privacyMode)); } catch { /* Privacy masking still works for this session. */ }
  }, [privacyMode]);
  useEffect(() => {
    document.body.dataset.route = path.replace(/^\//, "") || "panel";
    try { document.documentElement.dataset.theme = localStorage.getItem("saha-theme") ?? "ocean"; } catch { /* use default theme */ }
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColor) themeColor.content = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() || "#4fd1b5";
  }, [path]);
  useEffect(() => {
    if (!activeJobStartedAt) return;
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [activeJobId, activeJobStartedAt]);

  const isUsta = me.data?.isUsta ?? false;
  const hasFullAccess = me.data?.hasFullAccess === true;
  useEffect(() => {
    const snapshot = accessProbe.data;
    if (!me.data || !snapshot?.access) return;
    const accessChanged = snapshot.access.is_admin !== me.data.isAdmin || snapshot.access.is_premium !== me.data.hasFullAccess;
    const modulesChanged = Object.entries(snapshot.modules).some(([key, enabled]) => me.data?.moduleAccess[key] !== enabled);
    if (accessChanged || modulesChanged) void qc.invalidateQueries({ queryKey: ["me"] });
  }, [accessProbe.data, me.data, qc]);
  const canUseModule = (target: string) => {
    const module = moduleForPath(target);
    return !module || me.data?.canUseModule(module) !== false;
  };
  const canUsePath = (target: string) => {
    if (target === "/premium") return canUseModule(target);
    const feature = featureForPath(target);
    return canUseModule(target) && (!feature || me.data?.canUseFeature(feature) === true);
  };
  const pathFeature = featureForPath(path);
  useAppointmentReminders(isUsta && me.data?.canUseFeature("randevu") === true, () => void navigate({ to: "/randevu" }));
  useDebtReminders(isUsta && me.data?.canUseFeature("taksitler") === true, () => void navigate({ to: "/borc" }));
  useEffect(() => {
    const sync = () => void flushQueue();
    const refresh = () => void qc.invalidateQueries();
    window.addEventListener("online", sync);
    window.addEventListener("saha-synced", refresh);
    if (me.data?.id) sync();
    return () => { window.removeEventListener("online", sync); window.removeEventListener("saha-synced", refresh); };
  }, [me.data?.id, qc]);
  useEffect(() => {
    let active = true;
    const update = () => void pendingCount().then((n) => { if (active) setQueuedWrites(n); }).catch(() => {});
    update();
    window.addEventListener("saha-queue", update);
    window.addEventListener("saha-synced", update);
    window.addEventListener("online", update);
    return () => { active = false; window.removeEventListener("saha-queue", update); window.removeEventListener("saha-synced", update); window.removeEventListener("online", update); };
  }, [me.data?.id]);

  useEffect(() => {
    const onNavigate = (event: Event) => {
      const to = (event as CustomEvent<unknown>).detail;
      if (typeof to === "string" && to.startsWith("/")) void navigate({ to } as never);
    };
    const onPanel = () => void navigate({ to: "/panel" });
    const onSearch = (event: Event) => { setSearchSeed(String((event as CustomEvent<string>).detail ?? "")); setSearchOpen(true); };
    const onJob = () => { void navigate({ to: "/isler" }).then(() => window.setTimeout(() => window.dispatchEvent(new Event("saha-open-job-form")), 0)); };
    const onKeys = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLocaleLowerCase("en-US");
      if (key === "k") { event.preventDefault(); setSearchOpen(true); }
      else if (key === "n") { event.preventDefault(); onJob(); }
      else if (key === "/") { event.preventDefault(); toast.info("Kısayollar: Ctrl+N yeni iş · Ctrl+K ara · Ctrl+/ yardım"); }
    };
    window.addEventListener("saha-navigate", onNavigate);
    window.addEventListener("saha-open-panel", onPanel);
    window.addEventListener("saha-open-search", onSearch);
    window.addEventListener("saha-request-job-form", onJob);
    window.addEventListener("keydown", onKeys);
    return () => { window.removeEventListener("saha-navigate", onNavigate); window.removeEventListener("saha-open-panel", onPanel); window.removeEventListener("saha-open-search", onSearch); window.removeEventListener("saha-request-job-form", onJob); window.removeEventListener("keydown", onKeys); };
  }, [navigate]);

  useEffect(() => {
    if (!isUsta || openToday.length === 0) return;
    setShowOpenJobs(true);
    const timer = window.setTimeout(() => setShowOpenJobs(false), 3000);
    return () => window.clearTimeout(timer);
  }, [isUsta, me.data?.id, openToday.length]);

  useEffect(() => {
    const pageName: Record<string, string> = { "/panel": "Panel", "/isler": "İşler", "/cari": "Cari", "/yevmiye": "Yevmiye", "/ekipman": "Ekipman", "/doviz": "Döviz", "/randevu": "Randevular", "/banka": "Banka" };
    const base = `${pageName[path] ?? "Panel"} — Yevmiye & Finans`;
    if (!activeJob) { document.title = base; return; }
    const tick = () => {
      const seconds = Math.max(0, Math.floor((Date.now() - Date.parse(String(activeJob.payload.started_at))) / 1000));
      const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");
      const customerName = customers.data?.find((customer) => customer.id === activeJob.payload.customer_id)?.name;
      document.title = `▶ ${time} · ${customerName || String(activeJob.payload.title ?? "Aktif iş")}`;
    };
    tick(); const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [path, activeJob, customers.data]);

  useEffect(() => {
    const userId = me.data?.id ?? "guest";
    const pathKey = userCacheKey(userId, "usage");
    const legacyPathKey = `saha-usage:${userId}`;
    let previousPath = path; let enteredAt = Date.now();
    const recordTime = () => {
      const elapsed = Math.max(0, Math.min(4 * 60 * 60_000, Date.now() - enteredAt));
      try {
        const usage = JSON.parse(localStorage.getItem(pathKey) ?? localStorage.getItem(legacyPathKey) ?? "{}") as Record<string, number>;
        usage[previousPath] = (Number(usage[previousPath]) || 0) + elapsed;
        localStorage.setItem(pathKey, JSON.stringify(usage));
      } catch { /* local-only usage analytics are optional */ }
      previousPath = path; enteredAt = Date.now();
    };
    recordTime();
    return () => {
      const elapsed = Math.max(0, Math.min(4 * 60 * 60_000, Date.now() - enteredAt));
      try { const usage = JSON.parse(localStorage.getItem(pathKey) ?? localStorage.getItem(legacyPathKey) ?? "{}") as Record<string, number>; usage[path] = (Number(usage[path]) || 0) + elapsed; localStorage.setItem(pathKey, JSON.stringify(usage)); } catch { /* optional */ }
    };
  }, [path, me.data?.id]);

  useEffect(() => {
    try {
      document.documentElement.dataset.textScale = localStorage.getItem("saha-text-scale") ?? "normal";
      document.documentElement.dataset.colorblind = localStorage.getItem("saha-colorblind") === "true" ? "true" : "false";
    } catch { /* accessibility preferences can fall back to browser defaults */ }
  }, []);

  useEffect(() => {
    const userId = me.data?.id;
    if (!userId) return;
    const maxIdle = getRememberMe() ? 30 * 24 * 60 * 60_000 : 8 * 60 * 60_000;
    let ending = false;
    const touch = () => {
      if (ending) return;
      const last = readUserActivity(userId);
      if (last && Date.now() - last >= maxIdle) {
        ending = true;
        void supabase.auth.signOut({ scope: "local" }).finally(() => { clearClientStorage(); toast.info("Güvenlik için oturum kapatıldı. Yeniden giriş yapın."); });
        return;
      }
      markUserActivity(userId);
    };
    const timer = window.setInterval(touch, 60_000);
    const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
    for (const event of events) window.addEventListener(event, touch, { passive: true });
    touch();
    return () => { window.clearInterval(timer); for (const event of events) window.removeEventListener(event, touch); };
  }, [me.data?.id]);

  async function refresh() {
    setRefreshing(true);
    haptic();
    await qc.invalidateQueries();
    setRefreshing(false);
  }

  return (
    <div data-embedded-app={embeddedApp ? "true" : undefined} className={cn("relative mx-auto flex min-h-dvh w-full max-w-7xl flex-col overflow-x-clip", embeddedApp && "max-w-none")}>
      <aside className="hidden" aria-label="Ana gezinme">
        <Link to="/panel" className="flex items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/[0.06]">
          <img src={appLogo} alt="" className="size-10 rounded-2xl object-cover shadow-lg shadow-primary/20" onError={(event) => { event.currentTarget.src = defaultBrandMark; }} />
          <span className="min-w-0"><span className="block text-sm font-bold leading-tight tracking-tight">Yevmiye &amp; Finans</span><span className="block text-[11px] text-muted-foreground">İş ve finans yönetimi</span></span>
        </Link>
        <div className="mx-3 my-3 h-px bg-white/10" />
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">Çalışma alanı</p>
        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Sayfalar">
          {NAV.filter((item) => canUseModule(item.to)).map((item) => {
            const active = path.startsWith(item.to);
            const locked = !canUsePath(item.to);
            return <Link key={item.to} to={item.to} onClick={() => haptic(8)} aria-current={active ? "page" : undefined} className={cn("glass-nav-item group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200", active ? "is-active text-primary" : "text-muted-foreground hover:bg-white/[0.055] hover:text-foreground")}>
              <item.icon className="size-[18px] shrink-0" />
              <span className="flex-1">{t(item.label)}</span>{locked && <span className="rounded-full border border-primary/20 px-2 py-0.5 text-[9px] font-bold text-primary">PREMIUM</span>}
              {item.to === "/isler" && openToday.length > 0 && <span className="min-w-5 rounded-full bg-primary/15 px-1.5 text-center text-[10px] font-bold leading-5 text-primary">{openToday.length}</span>}
            </Link>;
          })}
          <div className="mx-3 my-3 h-px bg-white/10" />
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">Araçlar</p>
          {[
            { to: "/premium", label: "Premium plan", icon: Award },
            { to: "/borc", label: "Taksitler", icon: HandCoins },
            { to: "/randevu", label: "Randevular", icon: CalendarClock },
            { to: "/rapor", label: "Aylık rapor", icon: LayoutDashboard },
            { to: "/hesaplayici", label: "Maliyet hesaplayıcı", icon: Coins },
            { to: "/banka", label: "Banka", icon: Landmark },
            { to: "/giderler", label: "Giderler", icon: Receipt },
            { to: "/hava", label: "Hava durumu", icon: Cloud },
            { to: "/ayarlar", label: "Ayarlar", icon: Settings },
          ].filter((item) => canUseModule(item.to)).map((item) => {
            const active = path.startsWith(item.to);
            const locked = !canUsePath(item.to);
            return <Link key={item.to} to={item.to} onClick={() => haptic(8)} aria-current={active ? "page" : undefined} className={cn("glass-nav-item group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200", active ? "is-active text-primary" : "text-muted-foreground hover:bg-white/[0.055] hover:text-foreground")}><item.icon className="size-[18px] shrink-0"/><span className="flex-1">{t(item.label)}</span>{locked && <span className="rounded-full border border-primary/20 px-2 py-0.5 text-[9px] font-bold text-primary">PREMIUM</span>}</Link>;
          })}
        </nav>
        {isUsta && <Button onClick={() => { haptic(); setAddOpen(true); }} className="mt-3 h-12 w-full rounded-2xl shadow-lg shadow-primary/15"><Plus/>{t("Hızlı işlem ekle")}</Button>}
        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-black/10 p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">{me.data?.profile?.display_name?.slice(0, 1) || "U"}</span>
          <span className="min-w-0"><span className="block truncate text-xs font-semibold">{me.data?.profile?.display_name || "Usta hesabı"}</span><span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground"><span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.65)]"/>Çalışma alanı hazır</span></span>
        </div>
      </aside>

      <header className="sticky top-0 z-50 border-b bg-background/95 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur">
        <div className={cn("flex flex-wrap items-center gap-1.5", !isOnline && "text-destructive", activeJob && "text-primary")}><Link to="/panel" className="mr-1 flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary/15" aria-label="Panele dön"><img src={appLogo} alt="" className="size-full object-cover" onError={(event) => { event.currentTarget.src = defaultBrandMark; }}/></Link><Button variant="ghost"
          onClick={() => setSearchOpen(true)}
          className="flex h-10 min-w-0 basis-36 flex-1 justify-start gap-3 rounded-xl px-3 text-sm text-muted-foreground hover:bg-white/[0.06] lg:basis-auto"
        >
          <Search className="size-4" /><span className="truncate">{t("Ara: müşteri, iş, tutar…")}</span><kbd className="ml-auto hidden rounded-md border border-white/10 bg-black/10 px-1.5 py-0.5 text-[10px] font-medium lg:inline-block">Ctrl K</kbd>
        </Button><div className={cn("flex items-center gap-1", toolbarPosition === "top" && "ml-auto flex-wrap", toolbarPosition === "bottom" && "fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-[55] -translate-x-1/2 rounded-2xl border bg-background/95 p-1.5 shadow-xl backdrop-blur lg:bottom-4", toolbarPosition === "left" && "fixed left-2 top-1/2 z-[55] max-h-[80dvh] -translate-y-1/2 flex-col overflow-y-auto rounded-2xl border bg-background/95 p-1.5 shadow-xl backdrop-blur", toolbarPosition === "right" && "fixed right-2 top-1/2 z-[55] max-h-[80dvh] -translate-y-1/2 flex-col overflow-y-auto rounded-2xl border bg-background/95 p-1.5 shadow-xl backdrop-blur")}>
        {activeJob && <span className="hidden items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary sm:inline-flex" role="status"><span className="size-1.5 animate-pulse rounded-full bg-primary"/> {(() => { const seconds = Math.max(0, Math.floor((clockNow - Date.parse(String(activeJob.payload.started_at))) / 1000)); return `${String(Math.floor(seconds / 3600)).padStart(2, "0")}:${String(Math.floor(seconds % 3600 / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; })()}</span>}{isUsta&&<VoiceCommandButton onSearch={(query) => { setSearchSeed(query); setSearchOpen(true); }}/>}{isUsta&&<NotificationCenter/>}{!isUsta && <Button asChild variant="ghost" size="icon" title="Premium plan"><Link to="/premium"><Award/></Link></Button>}<Button type="button" variant="ghost" size="icon" title={privacyMode ? "Gizlilik modunu kapat" : "Gizlilik modunu aç"} aria-label={privacyMode ? "Gizlilik modunu kapat" : "Gizlilik modunu aç"} aria-pressed={privacyMode} onClick={() => setPrivacyMode((current) => !current)}>{privacyMode ? <EyeOff className="size-4"/> : <Eye className="size-4"/>}</Button><Button asChild variant="ghost" size="icon" title="Ayarlar" className="rounded-xl hover:bg-white/[0.07]"><Link to="/ayarlar"><Settings/></Link></Button><DropdownMenu modal={false}><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" title="Diğer bölümler" aria-label="Diğer bölümler"><MoreHorizontal/></Button></DropdownMenuTrigger><DropdownMenuContent align="end" side={toolbarPosition === "bottom" ? "top" : toolbarPosition === "left" ? "right" : toolbarPosition === "right" ? "left" : "bottom"} collisionPadding={12} className="z-[60] max-h-[min(70dvh,32rem)] overflow-y-auto">{[
          ...(isUsta ? [
            { to: "/alim", label: "Alım ve stok", icon: ShoppingCart },
            { to: "/rapor", label: "Raporlar", icon: ClipboardList },
            { to: "/hesaplayici", label: "Maliyet hesaplayıcı", icon: Calculator },
            { to: "/puantaj", label: "Puantaj", icon: CalendarDays },
            { to: "/ekipman", label: "Ekipman", icon: Wrench },
            { to: "/doviz", label: "Döviz", icon: Coins },
            { to: "/giderler", label: "Giderler", icon: Receipt },
            { to: "/banka", label: canUsePath("/banka") ? "Banka hareketleri" : "Banka · Premium", icon: Landmark },
            { to: "/borc", label: canUsePath("/borc") ? "Taksitler" : "Taksitler · Premium", icon: HandCoins },
            { to: "/randevu", label: "Randevular", icon: CalendarClock },
            { to: "/hava", label: "Hava durumu", icon: Cloud },
            { to: "/premium", label: "Premium plan", icon: Award },
          ] : [{ to: "/premium", label: "Premium plan", icon: Award }]),
        ].filter((item) => (isUsta || item.to === "/premium") && canUseModule(item.to)).map((item) => <DropdownMenuItem key={item.to} asChild><Link to={item.to} className="flex items-center gap-2"><item.icon className="size-4"/>{t(item.label)}{!canUsePath(item.to) && <span className="ml-auto text-[9px] font-bold text-primary">PREMIUM</span>}</Link></DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu></div></div>
        {isUsta && businessProfile.profileError && <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100" role="status"><Building2 className="size-4 shrink-0"/><span className="min-w-0 flex-1">{businessProfile.profileError}</span>{businessProfile.profiles.length === 0 && <Button asChild size="sm" variant="secondary"><Link to="/ayarlar">Ayarları aç</Link></Button>}<Button type="button" size="sm" variant="ghost" onClick={() => void businessProfile.refreshProfiles()}>Yenile</Button></div>}
        {hasFullAccess && businessProfile.isUsta && businessProfile.activeProfile && <div className="mt-2 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.045] px-3 py-2"><Building2 className="size-4 shrink-0 text-primary"/><label htmlFor="active-business-profile" className="sr-only">Etkin usta profili</label><select id="active-business-profile" value={businessProfile.activeProfileId ?? ""} onChange={(event) => businessProfile.switchProfile(event.target.value)} className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-foreground outline-none" aria-label="Etkin usta profili">{businessProfile.profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}{profile.is_default ? " · Varsayılan" : ""}{profile.is_archived ? " · Arşivli (yalnızca geçmiş)" : ""}</option>)}</select><span className="hidden text-[10px] text-muted-foreground sm:inline">Kayıt ve rapor kapsamı</span></div>}
        {(!isOnline || queuedWrites > 0) && <div className={cn("mt-2 flex items-center gap-1.5 text-xs font-semibold", isOnline ? "text-warning" : "text-destructive")} role="status"><span className={cn("size-2 rounded-full", isOnline ? "bg-warning" : "animate-pulse bg-destructive")}/>{!isOnline ? "Çevrimdışı" : "Senkronizasyon bekliyor"}{queuedWrites > 0 && <> · <CloudUpload className="size-3.5"/>{queuedWrites} kayıt</>}</div>}
        <nav className="mt-3 hidden items-center gap-1 overflow-x-auto border-t border-white/10 pt-2 lg:flex" aria-label={t("Ana gezinme")}>{NAV.filter((item) => canUseModule(item.to)).map((item) => {
          const active = path.startsWith(item.to);
          const locked = !canUsePath(item.to);
          return <Link key={item.to} to={item.to} onClick={() => haptic(8)} aria-current={active ? "page" : undefined} className={cn("flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors", active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground")}><item.icon className="size-4"/>{t(item.label)}{locked && <span className="text-[9px] font-bold text-primary">P</span>}</Link>;
        })}</nav>
      </header>

      <main
        className={cn("app-workspace w-full min-w-0 flex-1 px-4 pb-32 pt-4", toolbarPosition === "left" && "pl-14", toolbarPosition === "right" && "pr-14")}
        onTouchStart={(e) => {
          startY.current = window.scrollY <= 0 ? e.touches[0]?.clientY ?? null : null;
          const x = e.touches[0]?.clientX;
          edgeStartX.current = x !== undefined && x < 24 ? x : null;
        }}
        onTouchMove={(e) => {
          if (startY.current === null) return;
          const touch = e.touches[0];
          if (!touch) return;
          const d = touch.clientY - startY.current;
          setPull(d > 0 ? Math.min(d / 2, 80) : 0);
        }}
        onTouchEnd={(e) => {
          if (pull >= 60) void refresh();
          const touch = e.changedTouches[0];
          if (edgeStartX.current !== null && touch && touch.clientX - edgeStartX.current > Math.max(60, window.innerWidth * 0.22) && path !== "/panel" && window.history.length > 1) { haptic(12); window.history.back(); }
          edgeStartX.current = null;
          setPull(0);
          startY.current = null;
        }}
      >
        {showOpenJobs && openToday.length > 0 && <button type="button" onClick={() => { setShowOpenJobs(false); void navigate({ to: "/isler" }); }} className="mb-3 w-full rounded-xl border border-primary/30 bg-primary/10 p-3 text-left text-sm font-medium text-primary" role="status">Bugün {openToday.length} açık işiniz var · görmek için dokunun</button>}
        {(pull > 0 || refreshing) && (
          <div className="flex justify-center text-muted-foreground" style={{ height: refreshing ? 40 : pull }}>
            {refreshing ? <Loader2 className="mt-2 size-5 animate-spin" /> : <ArrowDown className={cn("mt-2 size-5 transition", pull >= 60 && "rotate-180 text-primary")} />}
          </div>
        )}
        {me.isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : !isUsta && !["/ayarlar", "/yevmiye", "/premium"].includes(path) ? (
          <div className="rounded-2xl border bg-card p-6 text-center">
            <h2 className="text-lg font-semibold">{t("Bu bölüm çalışma alanı sahibine açık")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("Ekip hesabınızın izin verdiği bölümleri kullanabilirsiniz.")}</p>
            <Button asChild className="mt-4"><Link to="/premium">{t("Premium planı incele")}</Link></Button>
          </div>
        ) : !canUseModule(path) ? (
          <div className="mx-auto max-w-md rounded-2xl border border-amber-500/25 bg-card p-6 text-center">
            <LockKeyhole className="mx-auto size-8 text-primary" />
            <h2 className="mt-3 text-lg font-semibold">{t("Bu bölüme erişiminiz kısıtlı")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("Bu bölüm hesabınız için yönetici tarafından kapatılmış. Erişim gerekiyorsa lütfen yetkili ile iletişime geçin.")}</p>
          </div>
        ) : pathFeature && !canUsePath(path) ? (
          <div className="mx-auto max-w-md rounded-2xl border bg-card p-6 text-center">
            <Landmark className="mx-auto size-8 text-primary" />
            <h2 className="mt-3 text-lg font-semibold">{t("Bu özellik şu an hesabınıza açık değil")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("Yönetici ücretsiz plan erişimlerini değiştirebilir. Premium hesabı veya yönetici tarafından ücretsiz erişim verilmiş hesaplar bu bölümü kullanabilir.")}</p>
            <Button asChild className="mt-4"><Link to="/premium">{t("Planları görüntüle")}</Link></Button>
          </div>
        ) : (
          <div key={path} className="min-w-0">
            <Outlet />
          </div>
        )}
      </main>

      {isUsta && mobileQuickAdd && path !== "/ayarlar" && <Button aria-label="Hızlı ekle" onClick={() => { haptic(); setAddOpen(true); }} className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-[max(1.25rem,calc(50%-18rem+1.25rem))] z-40 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg active:scale-95 lg:bottom-5"><Plus className="size-6" /></Button>}

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-xl grid-cols-6">
          {mobileNav.filter((target) => canUseModule(target)).map((target) => {
            const n = MOBILE_NAV_OPTIONS.find((item) => item.to === target)!;
            const active = path.startsWith(n.to);
            const locked = !canUsePath(n.to);
            return <Link
                key={n.to}
                to={n.to}
                onClick={() => haptic(8)}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex min-w-0 flex-col items-center gap-1 py-3 text-[11px] font-medium", active ? "text-primary" : "text-muted-foreground")}
              >
                <span className="relative"><n.icon className="size-5" />{locked && <span className="absolute -right-2 -top-1 rounded-full bg-primary px-1 text-[7px] font-bold text-primary-foreground">P</span>}</span>
                {t(n.label)}
                {n.to === "/isler" && openToday.length > 0 && <span className="absolute right-1/4 top-1 min-w-4 rounded-full bg-primary px-1 text-center text-[9px] leading-4 text-primary-foreground" aria-label={`${openToday.length} açık iş`}>{openToday.length}</span>}
              </Link>;

          })}
          <DropdownMenu modal={false}><DropdownMenuTrigger asChild><Button variant="ghost" aria-label={t("Daha fazla bölüm")} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-none text-[11px] font-medium text-muted-foreground"><Menu className="size-5"/>{t("Daha fazla")}</Button></DropdownMenuTrigger><DropdownMenuContent side="top" align="end" collisionPadding={12} className="z-[60] mb-2 max-h-[min(70dvh,32rem)] w-56 overflow-y-auto">{MOBILE_NAV_OPTIONS.filter((item) => !mobileNav.includes(item.to) && (isUsta || item.to === "/premium") && canUseModule(item.to)).map((item) => <DropdownMenuItem key={item.to} asChild><Link to={item.to} className="flex min-h-11 items-center gap-2"><item.icon className="size-4"/>{t(item.label)}{!canUsePath(item.to) && <span className="ml-auto text-[9px] font-bold text-primary">PREMIUM</span>}</Link></DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
        </div>
      </nav>

      {isUsta && <GlobalSearch open={searchOpen} initialQuery={searchSeed} onOpenChange={(open) => { setSearchOpen(open); if (!open) setSearchSeed(""); }} onPick={(id) => navigate({ to: "/cari/$id", params: { id } })} />}
      {isUsta && <QuickAdd open={addOpen} onOpenChange={setAddOpen} />}
      {me.data && <DeviceLock user={me.data.id} />}
    </div>
  );
}
