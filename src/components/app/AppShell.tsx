import { useLegalPreferences } from "@/lib/legal-preferences";
import { Link, Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { lazy, memo, Suspense, useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { LayoutDashboard, Users, UserPlus, Receipt, Settings, Plus, Search, Loader2, ArrowDown, ArrowUp, HardHat, CalendarDays, Wrench, CalendarClock, Cloud, CloudUpload, Landmark, Coins, HandCoins, Building2, MoreHorizontal, Menu, Calculator, ShoppingCart, ClipboardList, Eye, EyeOff, LockKeyhole, Sparkles, Palette, Waves, Boxes, HeartPulse, BookOpen, Columns3, Truck, Map, FileText } from "lucide-react";
import { FEATURE_NAV } from "@/lib/app-navigation";
import { Button } from "@/components/ui/button";
import { DeviceLock } from "./DeviceLock";
import { useEffect } from "react";
import { flushQueue, pendingCount, refreshCachedReads } from "@/lib/offline";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptic";
import { useMe } from "@/hooks/use-me";
import { clearClientStorage, userCacheKey } from "@/lib/security/appGuard";
import { recordSectionUsage } from "@/lib/section-usage";
import { GlobalSearch } from "./GlobalSearch";
const QuickAdd = lazy(() => import("./QuickAdd").then(m => ({ default: m.QuickAdd })));
import { useAppointmentReminders, useDebtReminders, usePlanReminders } from "@/lib/reminders";
import { NotificationCenter } from "@/components/app/NotificationCenter";
import { WorkspaceTour } from "@/components/app/WorkspaceTour";
import { supabase } from "@/integrations/supabase/client";
import { VoiceCommandButton } from "@/components/app/VoiceCommandButton";
import { useRecords } from "@/lib/work";
import { useCustomers } from "@/lib/data";
import { toast } from "sonner";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { defaultBrandMark, useAppBranding } from "@/lib/app-branding";
import { readUserActivity, markUserActivity } from "@/lib/auth-activity";
import { getRememberMe } from "@/integrations/supabase/rememberedAuthStorage";
import { getMotion, setMotion, initializeMotion, type MotionMode } from "@/lib/motion";
import { APP_NAME } from "@/config/app";
import { useLanguage } from "@/lib/language";
import { clearBankKeyCache } from "@/lib/bank";
import { AppLoadingState } from "@/components/app/AppLoadingState";
import { usePlatformNavigation } from "@/lib/platform-navigation";
import { useSignOut } from "@/hooks/use-sign-out";
import { LogOut, Star, Clock3 } from "lucide-react";
import { featureAudience } from "@/lib/workspace-audiences";
import { useApprenticeSection, type ApprenticeSection } from "@/lib/apprentice-navigation";

const NAV = [
  { to: "/isler", label: "İşler", icon: HardHat },
  { to: "/cari", label: "Cari", icon: Users },
  { to: "/yevmiye", label: "Yevmiye", icon: CalendarDays },
  { to: "/ekipman", label: "Ekipman", icon: Wrench },
  { to: "/doviz", label: "Döviz", icon: Coins },
  { to: "/yapay-zeka", label: "Yapay Zeka", icon: Sparkles },
  { to: "/panel", label: "Panel", icon: LayoutDashboard },
] as const;
const APPRENTICE_NAV: { section: ApprenticeSection; label: string; icon: typeof MoreHorizontal }[] = [
  { section: "panel", label: "Panel", icon: LayoutDashboard },
  { section: "takvim", label: "Yevmiye", icon: CalendarDays },
  { section: "odemeler", label: "Ödemeler", icon: HandCoins },
  { section: "izinler", label: "İzinler", icon: CalendarClock },
];

const MOBILE_NAV_OPTIONS = [
  { to: "/panel", label: "Panel", icon: LayoutDashboard }, { to: "/isler", label: "İşler", icon: HardHat },
  { to: "/cari", label: "Cari", icon: Users }, { to: "/yevmiye", label: "Yevmiye", icon: CalendarDays },
  { to: "/ekipman", label: "Ekipman", icon: Wrench }, { to: "/doviz", label: "Döviz", icon: Coins },
  { to: "/randevu", label: "Randevular", icon: CalendarClock }, { to: "/rapor", label: "Rapor", icon: ClipboardList },
  { to: "/banka", label: "Kasa & Para Akışı", icon: Landmark }, { to: "/giderler", label: "Giderler", icon: Receipt },
  { to: "/hava", label: "Hava", icon: Cloud }, { to: "/borc", label: "Borç", icon: HandCoins },
  { to: "/ayarlar", label: "Ayarlar", icon: Settings },
  { to: "/alim", label: "Alım & stok", icon: ShoppingCart }, { to: "/puantaj", label: "Puantaj", icon: ClipboardList },
  { to: "/hesaplayici", label: "Maliyet", icon: Calculator },
  { to: "/teklif", label: "Teklif", icon: ClipboardList },
  { to: "/stok", label: "Malzeme ve Stok", icon: Boxes },
  { to: "/garanti", label: "Garanti ve Servis", icon: Wrench },
  { to: "/saglik", label: "Finansal Sağlık", icon: HeartPulse },
  { to: "/tekrarlayan", label: "Tekrarlayan İşlemler", icon: CalendarClock },
  { to: "/yapay-zeka", label: "Yapay Zeka", icon: Sparkles },
] as const;
type MobileNavPath = typeof MOBILE_NAV_OPTIONS[number]["to"];
const DEFAULT_MOBILE_NAV: MobileNavPath[] = ["/panel", "/isler", "/cari", "/yevmiye", "/ekipman"];
const featureIcons = { "/metraj":Calculator, "/gunluk":BookOpen, "/plan":Columns3, "/tedarikci":Truck, "/rota":Map, "/sozlesme":FileText };
const featureMenu = FEATURE_NAV.map(item => ({...item,icon:featureIcons[item.to]}));
const StableRouteOutlet = memo(function StableRouteOutlet() { return <Outlet />; });
function ShellMenu({ label, items, children, actions, triggerClassName = "" }: {
  label: string;
  items: Array<{ to: string; label: string; icon: typeof MoreHorizontal; locked?: boolean; category?: string; description?: string }>;
  children: ReactNode;
  actions?: ReactNode;
  triggerClassName?: string;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [shortcuts, setShortcuts] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("saha-menu-shortcuts") || "{}") as { favorites?: unknown; recent?: unknown };
      const list = (value: unknown) => Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string").slice(0, 12) : [];
      return { favorites: list(saved.favorites), recent: list(saved.recent) };
    } catch { return { favorites: [] as string[], recent: [] as string[] }; }
  });
  const updateShortcuts = (change: (old: typeof shortcuts) => typeof shortcuts) => {
    setShortcuts(old => {
      const next = change(old);
      try { localStorage.setItem("saha-menu-shortcuts", JSON.stringify(next)); } catch { /* Storage can be unavailable. */ }
      return next;
    });
  };
  const visit = (to: string) => {
    updateShortcuts(old => ({ ...old, recent: [to, ...old.recent.filter(path => path !== to)].slice(0, 5) }));
    setOpen(false);
  };
  const toggleFavorite = (to: string) => updateShortcuts(old => ({ ...old,
    favorites: old.favorites.includes(to) ? old.favorites.filter(path => path !== to) : [to, ...old.favorites].slice(0, 12) }));
  const normalize = (value: string) => value.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const filtered = items.filter(item => normalize(item.label).includes(normalize(search.trim())));
  const row = (item: typeof items[number]) => <div key={item.to} className="flex items-center gap-1">
    {item.to.startsWith("#") ? <a href={`#${item.to.slice(1)}`} onClick={() => visit(item.to)} className="flex min-h-12 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-accent focus-visible:bg-accent"><item.icon className="size-5 text-primary"/>{item.label}</a> : <Link to={item.to} preload="intent" onClick={() => visit(item.to)} className="flex min-h-12 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-accent focus-visible:bg-accent">
    <item.icon className="size-5 shrink-0 text-primary" aria-hidden="true"/><span className="min-w-0 flex-1 font-medium">{item.label}</span>{item.locked && <span className="text-xs text-muted-foreground">Kısıtlı</span>}
    </Link>}
    {!item.to.startsWith("#") && <button type="button" aria-label={`${item.label} · ${t(shortcuts.favorites.includes(item.to) ? "Favorilerden çıkar" : "Favorilere ekle")}`} aria-pressed={shortcuts.favorites.includes(item.to)} onClick={() => toggleFavorite(item.to)} className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent"><Star className={cn("size-4", shortcuts.favorites.includes(item.to) && "fill-primary text-primary")}/></button>}
  </div>;
  const favoriteItems = shortcuts.favorites.flatMap(to => filtered.filter(item => item.to === to));
  const recentItems = shortcuts.recent.flatMap(to => filtered.filter(item => item.to === to)).filter(item => !shortcuts.favorites.includes(item.to));
  return <Sheet open={open} onOpenChange={(value) => { setOpen(value); if (!value) setSearch(""); }}>
    <SheetTrigger asChild><button type="button" aria-label={label} className={triggerClassName}>{children}</button></SheetTrigger>
    <SheetContent side="bottom" className="mx-auto flex max-h-[85dvh] w-full max-w-lg flex-col gap-3 overflow-hidden p-4 sm:max-w-lg">
      <SheetTitle>{label}</SheetTitle><SheetDescription className="sr-only">{t("Bölümleri ve uygulama seçeneklerini açın.")}</SheetDescription>
      <label className="flex min-h-12 items-center gap-2 rounded-xl border px-3"><Search className="size-4 text-muted-foreground"/><input value={search} onChange={event => setSearch(event.target.value)} placeholder={t("Bölüm ara")} aria-label={t("Bölüm ara")} className="min-w-0 flex-1 bg-transparent text-base outline-none"/></label>
      <div className="min-h-0 overflow-y-auto overscroll-contain pb-2">
        {!search && favoriteItems.length > 0 && <section className="border-b py-2"><h3 className="flex items-center gap-2 px-3 py-1 text-xs font-semibold text-muted-foreground"><Star className="size-3.5"/>{t("Favoriler")}</h3>{favoriteItems.map(row)}</section>}
        {!search && recentItems.length > 0 && <section className="border-b py-2"><h3 className="flex items-center gap-2 px-3 py-1 text-xs font-semibold text-muted-foreground"><Clock3 className="size-3.5"/>{t("Son kullanılanlar")}</h3>{recentItems.slice(0, 3).map(row)}</section>}
        {["Saha ve işler", "Finans ve ekip", "Ortak", "Ayarlar"].map(category => {
          const group = filtered.filter(item => (item.category || "Ayarlar") === category);
          return group.length > 0 && <section key={category} className="border-b py-2 last:border-0"><h3 className="px-3 py-1 text-xs font-semibold text-muted-foreground">{t(category)}</h3>{group.map(row)}</section>;
        })}
        {!filtered.length && <p className="px-3 py-4 text-sm text-muted-foreground">{t("Bölüm bulunamadı.")}</p>}
        {!search && actions && <div className="mt-2 border-t pt-2">{actions}</div>}
      </div>
    </SheetContent>
  </Sheet>;
}
const ROUTE_MODULES: Record<string, string> = {
  "/panel": "panel", "/isler": "isler", "/cari": "cari", "/yevmiye": "yevmiye",
  "/giderler": "giderler", "/ayarlar": "ayarlar", "/banka": "banka", "/borc": "borc",
  "/randevu": "randevu", "/ekipman": "ekipman", "/doviz": "doviz", "/rapor": "rapor",
  "/alim": "alim", "/puantaj": "puantaj", "/hava": "hava", "/hesaplayici": "hesaplayici", "/yapay-zeka": "yapay-zeka",
  "/metraj":"metraj", "/gunluk":"gunluk", "/plan":"plan", "/tedarikci":"tedarikci", "/rota":"rota", "/sozlesme":"sozlesme",
};
const moduleForPath = (path: string) => Object.entries(ROUTE_MODULES).find(([route]) => path === route || path.startsWith(`${route}/`))?.[1];

function ActiveJobClock({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  const [expanded, setExpanded] = useState(false);
  const pillRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!expanded) return;
    const closeOnOutsideTap = (event: PointerEvent) => { if (event.target instanceof Node && !pillRef.current?.contains(event.target)) setExpanded(false); };
    document.addEventListener("pointerdown", closeOnOutsideTap);
    return () => document.removeEventListener("pointerdown", closeOnOutsideTap);
  }, [expanded]);
  const seconds = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0")).join(":");
  return <div ref={pillRef} className={`live-activity-pill ${expanded ? "is-expanded" : ""}`}>
    <button type="button" className="inline-flex items-center gap-2" aria-expanded={expanded} aria-label={`Aktif iş süresi ${time}`} onClick={() => { haptic.light(); setExpanded((value) => !value); }}><span className="live-activity-dot"/><span className="hidden sm:inline">Aktif iş</span><span className="num" role="timer">{time}</span><span aria-hidden="true">{expanded ? "−" : "+"}</span></button>
    {expanded && <Link to="/isler" preload="intent" className="live-activity-detail" onClick={() => setExpanded(false)}>Açık işe git <span aria-hidden="true">→</span></Link>}
  </div>;
}

export function AppShell() {
  const router = useRouter();
  const { t } = useLanguage();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const me = useMe();
  useEffect(() => {
    if (!me.data?.isUsta || !navigator.onLine) return;
    const targets = ["/panel", "/isler", "/cari", "/yevmiye"] as const;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const warm = async (index: number) => {
      if (cancelled || index >= targets.length) return;
      try { await router.preloadRoute({ to: targets[index] }); } catch { /* Navigation can retry. */ }
      if (!cancelled) timer = setTimeout(() => void warm(index + 1), 400);
    };
    timer = setTimeout(() => void warm(0), 1500);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [router, me.data?.isUsta]);
  const appBranding = useAppBranding();
  const appLogo = appBranding.data || defaultBrandMark;
  const businessProfile = useBusinessProfile();
  const qc = useQueryClient();
  const { signOut, busy: signingOut } = useSignOut();
  const [searchOpen, setSearchOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [queuedWrites, setQueuedWrites] = useState(0);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const [searchSeed, setSearchSeed] = useState("");
  const [motionMode, setMotionMode] = useState<MotionMode>(() => getMotion());
  const handleSearchOpenChange = useCallback((open: boolean) => {
    setSearchOpen(open);
    if (!open) setSearchSeed("");
  }, []);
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
  const { status: legalStatus } = useLegalPreferences();
  const usageTrackingEnabled = legalStatus.analytics;
  const usageEnabledRef = useRef(usageTrackingEnabled);
  usageEnabledRef.current = usageTrackingEnabled;
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [longPressedPath, setLongPressedPath] = useState<string | null>(null);
  const startY = useRef<number | null>(null);
  const edgeStartX = useRef<number | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const longPressHintTimer = useRef<number | null>(null);
  useEffect(() => {
    const syncMotion = (event: Event) => setMotionMode((event as CustomEvent<MotionMode>).detail);
    window.addEventListener("motion-change", syncMotion);
    return () => window.removeEventListener("motion-change", syncMotion);
  }, []);
  useEffect(() => {
    const update = () => { setShowScrollTop(window.scrollY > 720); setIsScrolled(window.scrollY > 12); };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setKeyboardOpen(window.innerHeight - viewport.height > 140);
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => { viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); };
  }, []);
  useEffect(() => {
    const openQuickAdd = () => { setQuickMenuOpen(true); };
    window.addEventListener("saha-open-quick-add", openQuickAdd);
    return () => window.removeEventListener("saha-open-quick-add", openQuickAdd);
  }, []);

  useEffect(() => () => {
    if (longPressTimer.current !== null) window.clearTimeout(longPressTimer.current);
    if (longPressHintTimer.current !== null) window.clearTimeout(longPressHintTimer.current);
  }, []);
  // Keep route shells light: loading every large record set on every screen
  // starves the main thread when a drawer or input is opened.
  const jobs = useRecords("job", ["/panel", "/isler", "/yevmiye"].some((prefix) => path.startsWith(prefix)));
  const navigation = usePlatformNavigation();
  const configuredMobileNav = useMemo(() => {
    const valid = (navigation.data?.mobile_nav ?? []).filter((path): path is MobileNavPath => MOBILE_NAV_OPTIONS.some((item) => item.to === path));
    return valid.length === 5 && new Set(valid).size === 5 ? valid : [...DEFAULT_MOBILE_NAV];
  }, [navigation.data]);
  const mobileQuickAdd = navigation.data?.quick_add_visible ?? true;
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const apprenticeSection = useApprenticeSection();
  const isApprentice = Boolean(me.data?.isApprentice && !me.data.accessCheckError);
  const [quickAddKind, setQuickAddKind] = useState<"customer" | "tx" | "expense" | null>(null);
  const handleQuickAddOpenChange = useCallback((open: boolean) => {
    setAddOpen(open);
    if (!open) setQuickAddKind(null);
  }, []);
  const customers = useCustomers(["/panel", "/isler", "/cari"].some((prefix) => path.startsWith(prefix)));
  const openToday = useMemo(() => {
    const today = new Date().toLocaleDateString("sv-SE");
    return (jobs.data ?? []).filter((job) => job.payload.date === today && job.payload.status !== "Tamamlandı" && job.payload.status !== "İptal");
  }, [jobs.data]);
  const activeJob = useMemo(() => (jobs.data ?? [])
    .filter((job) => Boolean(job.payload.started_at) && job.payload.status !== "Tamamlandı")
    .sort((a, b) => String(b.payload.started_at).localeCompare(String(a.payload.started_at)))[0], [jobs.data]);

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
    try {
      const root = document.documentElement;
      const storedTheme = localStorage.getItem("app_theme") ?? localStorage.getItem("saha-app-mode");
      root.dataset.appTheme = storedTheme === "emerald" || storedTheme === "soft-light" ? storedTheme : "obsidian";
      root.dataset.appMode = root.dataset.appTheme === "soft-light" ? "light" : "dark";
      initializeMotion();
    } catch { document.documentElement.dataset.appMode = "dark"; }
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColor) themeColor.content = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() || "#4fd1b5";
  }, [path]);
  const isUsta = me.data?.isUsta ?? false;
  const canUseModule = (target: string) => {
    if (isApprentice && target === "/odemelerim") return true;
    const module = moduleForPath(target);
    return isUsta && (!module || me.data?.canUseModule(module) !== false);
  };
  const mobileNav = [...new Set([...configuredMobileNav, ...DEFAULT_MOBILE_NAV, ...MOBILE_NAV_OPTIONS.map(n => n.to)])]
    .filter(canUseModule).slice(0, 5);
  const canUsePath = (target: string) => canUseModule(target);
  const menuItems = (mobile: boolean) => [
    ...MOBILE_NAV_OPTIONS.filter(item => (!mobile || !mobileNav.includes(item.to)) &&
      (item.to === "/ayarlar" || (isUsta && canUseModule(item.to)))),
    ...(isUsta ? featureMenu.filter(item => canUseModule(item.to)) : []),
  ].map(item => {
    const audience = featureAudience(item.to);
    return { ...item, category: item.to === "/ayarlar" ? "Ayarlar" : audience === "usta" ? "Saha ve işler" : audience === "isveren" ? "Finans ve ekip" : "Ortak",
      label: t(item.label), locked: !canUsePath(item.to) };
  });
  const openAppointments = useCallback(() => { router.history.push("/randevu"); }, [router]);
  const openDebts = useCallback(() => { router.history.push("/borc"); }, [router]);
  useAppointmentReminders(isUsta && me.data?.canUseFeature("randevu") === true, openAppointments);
  useDebtReminders(isUsta && me.data?.canUseFeature("taksitler") === true, openDebts);
  usePlanReminders(isUsta);
  useEffect(() => {
    const sync = () => void flushQueue();
    const refresh = (event: Event) => {
      const tables = new Set((event as CustomEvent<string[]>).detail ?? []);
      const queryKeys = [
        ...(tables.has("customers") ? [["customers"]] : []),
        ...(tables.has("transactions") || tables.has("customers") ? [["transactions"]] : []),
        ...(tables.has("expenses") ? [["expenses"]] : []),
        ...(tables.has("work_records") ? (Array.from(tables).filter((label) => label.startsWith("work:")).length ? Array.from(tables).filter((label) => label.startsWith("work:")).map((label) => ["work", label.slice(5)]) : [["work"]]) : []),
        ...(tables.has("message_templates") ? [["templates"]] : []),
      ];
      for (const queryKey of queryKeys) void qc.invalidateQueries({ queryKey });
    };
    window.addEventListener("online", sync);
    window.addEventListener("saha-synced", refresh);
    window.addEventListener("saha-local-changed", refresh);
    if (me.data?.id) sync();
    return () => { window.removeEventListener("online", sync); window.removeEventListener("saha-synced", refresh); window.removeEventListener("saha-local-changed", refresh); };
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
      if (typeof to === "string" && to.startsWith("/") && !to.startsWith("//")) router.history.push(to);
    };
    const onPanel = () => router.history.push(me.data?.isApprentice ? "/odemelerim#panel" : "/panel");
    const onSearch = (event: Event) => { setSearchSeed(String((event as CustomEvent<string>).detail ?? "").trim()); setSearchOpen(true); };
    const onJob = () => router.history.push("/isler?action=new");
    const onKeys = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLocaleLowerCase("en-US");
      if (key === "k") { event.preventDefault(); if (me.data?.isApprentice) window.dispatchEvent(new Event("saha-personal-search")); else setSearchOpen(true); }
      else if (key === "n" && me.data?.isUsta) { event.preventDefault(); onJob(); }
      else if (key === "/") { event.preventDefault(); toast.info("Kısayollar: Ctrl+N yeni iş · Ctrl+K ara · Ctrl+/ yardım"); }
    };
    window.addEventListener("saha-navigate", onNavigate);
    window.addEventListener("saha-open-panel", onPanel);
    window.addEventListener("saha-open-search", onSearch);
    window.addEventListener("saha-request-job-form", onJob);
    window.addEventListener("keydown", onKeys);
    return () => { window.removeEventListener("saha-navigate", onNavigate); window.removeEventListener("saha-open-panel", onPanel); window.removeEventListener("saha-open-search", onSearch); window.removeEventListener("saha-request-job-form", onJob); window.removeEventListener("keydown", onKeys); };
  }, [router, me.data?.isApprentice, me.data?.isUsta]);

  useEffect(() => {
    if (!isUsta || openToday.length === 0) return;
    setShowOpenJobs(true);
    const timer = window.setTimeout(() => setShowOpenJobs(false), 3000);
    return () => window.clearTimeout(timer);
  }, [isUsta, me.data?.id, openToday.length]);

  useEffect(() => {
    const pageName: Record<string, string> = { "/panel": "Panel", "/isler": "İşler", "/cari": "Cari", "/yevmiye": "Yevmiye", "/ekipman": "Ekipman", "/doviz": "Döviz", "/randevu": "Randevular", "/banka": "Kasa & Para Akışı" };
    const base = `${pageName[path] ?? "Panel"} — ${APP_NAME}`;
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
    if (!usageTrackingEnabled) return;
    const userId = me.data?.id ?? "guest";
    const pathKey = userCacheKey(userId, "usage");
    const legacyPathKey = `saha-usage:${userId}`;
    let previousPath = path; let enteredAt = Date.now();
    const recordTime = () => {
      const elapsed = Math.max(0, Math.min(4 * 60 * 60_000, Date.now() - enteredAt));
      try {
        const usage = JSON.parse(localStorage.getItem(pathKey) ?? localStorage.getItem(legacyPathKey) ?? "{}") as Record<string, number>;
        localStorage.setItem(pathKey, JSON.stringify(recordSectionUsage(usage, previousPath, elapsed)));
      } catch { /* local-only usage analytics are optional */ }
      previousPath = path; enteredAt = Date.now();
    };
    recordTime();
    return () => {
      if (!usageEnabledRef.current) return;
      const elapsed = Math.max(0, Math.min(4 * 60 * 60_000, Date.now() - enteredAt));
      try { const usage = JSON.parse(localStorage.getItem(pathKey) ?? localStorage.getItem(legacyPathKey) ?? "{}") as Record<string, number>; localStorage.setItem(pathKey, JSON.stringify(recordSectionUsage(usage, path, elapsed))); } catch { /* optional */ }
    };
  }, [path, me.data?.id, usageTrackingEnabled]);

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
    let lastActivityWrite = 0;
    const touch = () => {
      if (ending) return;
      const last = readUserActivity(userId);
      if (last && Date.now() - last >= maxIdle) {
        ending = true;
        void supabase.auth.signOut({ scope: "local" }).finally(() => { clearClientStorage(); clearBankKeyCache(userId); qc.clear(); toast.info("Güvenlik için oturum kapatıldı. Yeniden giriş yapın."); });
        return;
      }
      // Pointer/scroll events can fire in bursts. Keep the security timestamp
      // current without synchronously writing localStorage for every event.
      if (Date.now() - lastActivityWrite >= 30_000) {
        lastActivityWrite = Date.now();
        markUserActivity(userId, lastActivityWrite);
      }
    };
    const timer = window.setInterval(touch, 60_000);
    touch();
    // Activity is sampled by the interval. Do not attach global pointer/keyboard
    // listeners: modal inputs and drawers must remain isolated from shell work.
    return () => { window.clearInterval(timer); };
  }, [me.data?.id]);

  async function refresh() {
    setRefreshing(true);
    haptic();
    refreshCachedReads();
    await qc.invalidateQueries();
    setRefreshing(false);
  }

  const shellPreferences = <div className="shell-preferences">
    <button type="button" disabled={signingOut} onClick={() => void signOut()}><LogOut className="size-4"/>{signingOut ? "Çıkış yapılıyor…" : t("Çıkış yap")}</button>
    <button type="button" onClick={() => { const root = document.documentElement; const next = root.dataset.appTheme === "obsidian" ? "emerald" : root.dataset.appTheme === "emerald" ? "soft-light" : "obsidian"; root.dataset.appTheme = next; root.dataset.appMode = next === "soft-light" ? "light" : "dark"; try { localStorage.setItem("app_theme", next); } catch { /* session theme remains active */ } }}><Palette className="size-4"/>{t("Tema")}</button>
    <button type="button" onClick={() => { const next: Record<MotionMode, MotionMode> = { full: "subtle", subtle: "off", off: "full" }; const mode = next[motionMode]; setMotion(mode); haptic.light(); toast.success(`Hareket: ${mode === "full" ? "Tam" : mode === "subtle" ? "Sade" : "Kapalı"}`); }}><Waves className="size-4"/>{t("Hareket")}: {motionMode === "full" ? "Tam" : motionMode === "subtle" ? "Sade" : "Kapalı"}</button>
    <button type="button" aria-pressed={privacyMode} onClick={() => setPrivacyMode((current) => !current)}>{privacyMode ? <EyeOff className="size-4"/> : <Eye className="size-4"/>}{privacyMode ? "Tutarları göster" : "Tutarları gizle"}</button>
  </div>;
  const apprenticeMenu = [
    { to: "#ayarlar", label: t("Ayarlar"), icon: Settings },
    { to: "#sifre", label: t("Şifre değiştir"), icon: LockKeyhole },
  ];
  return (
    <div data-saha-shell data-embedded-app={embeddedApp ? "true" : undefined} className={cn("relative mx-auto flex min-h-dvh w-full max-w-7xl flex-col overflow-x-clip", embeddedApp && "max-w-none")}>
      {me.data?.id && <WorkspaceTour key={me.data.id} userId={me.data.id} isOwner={isUsta}/>}
      {!isApprentice && <aside className="hidden" aria-label="Ana gezinme">
        <Link to="/panel" className="flex items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/[0.06]">
          <img src={appLogo} alt="" className="size-10 rounded-2xl object-cover shadow-lg shadow-primary/20" onError={(event) => { event.currentTarget.src = defaultBrandMark; }} />
          <span className="min-w-0"><span className="block text-sm font-bold leading-tight tracking-tight">{APP_NAME}</span><span className="block text-[11px] text-muted-foreground">İş ve finans yönetimi</span></span>
        </Link>
        <div className="mx-3 my-3 h-px bg-white/10" />
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">Çalışma alanı</p>
        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Sayfalar">
          {NAV.filter((item) => canUseModule(item.to)).map((item) => {
            const active = path.startsWith(item.to);
            const locked = !canUsePath(item.to);
            return <Link key={item.to} to={item.to} preload="intent" onClick={() => haptic(8)} aria-current={active ? "page" : undefined} className={cn("glass-nav-item group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200", active ? "is-active text-primary" : "text-muted-foreground hover:bg-white/[0.055] hover:text-foreground")}>
              <item.icon className="size-[18px] shrink-0" />
              <span className="flex-1">{t(item.label)}</span>{locked && <span className="rounded-full border border-primary/20 px-2 py-0.5 text-[9px] font-bold text-primary">KISITLI</span>}
              {item.to === "/isler" && openToday.length > 0 && <span className="min-w-5 rounded-full bg-primary/15 px-1.5 text-center text-[10px] font-bold leading-5 text-primary">{openToday.length}</span>}
            </Link>;
          })}
          <div className="mx-3 my-3 h-px bg-white/10" />
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">Araçlar</p>
          {[
            { to: "/borc", label: "Taksitler", icon: HandCoins },
            { to: "/randevu", label: "Randevular", icon: CalendarClock },
            { to: "/rapor", label: "Aylık rapor", icon: LayoutDashboard },
            { to: "/hesaplayici", label: "Maliyet hesaplayıcı", icon: Coins },
            { to: "/teklif", label: "Teklif ve Proforma", icon: ClipboardList },
            { to: "/stok", label: "Malzeme ve Stok", icon: Boxes },
            { to: "/garanti", label: "Garanti ve Servis", icon: Wrench },
            { to: "/saglik", label: "Finansal Sağlık", icon: HeartPulse },
            { to: "/tekrarlayan", label: "Tekrarlayan İşlemler", icon: CalendarClock },
            { to: "/banka", label: "Kasa & Para Akışı", icon: Landmark },
            { to: "/giderler", label: "Giderler", icon: Receipt },
            { to: "/hava", label: "Hava durumu", icon: Cloud },
            { to: "/ayarlar", label: "Ayarlar", icon: Settings },
          ].filter((item) => canUseModule(item.to)).map((item) => {
            const active = path.startsWith(item.to);
            const locked = !canUsePath(item.to);
            return <Link key={item.to} to={item.to} preload="intent" onClick={() => haptic(8)} aria-current={active ? "page" : undefined} className={cn("glass-nav-item group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200", active ? "is-active text-primary" : "text-muted-foreground hover:bg-white/[0.055] hover:text-foreground")}><item.icon className="size-[18px] shrink-0"/><span className="flex-1">{t(item.label)}</span>{locked && <span className="rounded-full border border-primary/20 px-2 py-0.5 text-[9px] font-bold text-primary">KISITLI</span>}</Link>;
          })}
        </nav>
        {isUsta && <Button onClick={() => { haptic(); setAddOpen(true); }} className="mt-3 h-12 w-full rounded-2xl shadow-lg shadow-primary/15"><Plus/>{t("Hızlı işlem ekle")}</Button>}
        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-black/10 p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">{me.data?.profile?.display_name?.slice(0, 1) || "U"}</span>
          <span className="min-w-0"><span className="block truncate text-xs font-semibold">{me.data?.profile?.display_name || "Usta hesabı"}</span><span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground"><span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.65)]"/>Çalışma alanı hazır</span></span>
        </div>
      </aside>}

      <header className={cn("relative sticky top-0 z-[60] pointer-events-auto border-b bg-background/95 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur transition-[border-color,box-shadow] duration-[180ms]", isScrolled ? "border-border/85 shadow-md" : "border-border/30 shadow-none")}>
        <div className={cn("flex min-w-0 items-center gap-1.5", !isOnline && "text-destructive", activeJob && "text-primary")}><Link to={isApprentice ? "/odemelerim" : "/panel"} className="mr-1 flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary/15" aria-label="Panele dön"><img src={appLogo} alt="" width={36} height={36} style={{ width: 36, height: 36, objectFit: "cover" }} className="size-full object-cover" onError={(event) => { event.currentTarget.src = defaultBrandMark; }}/></Link><Button variant="ghost"
          onClick={() => isApprentice ? window.dispatchEvent(new Event("saha-personal-search")) : setSearchOpen(true)}
          className="flex h-10 min-w-0 basis-0 flex-1 justify-start gap-3 rounded-xl px-3 text-sm text-muted-foreground hover:bg-white/[0.06] lg:basis-auto"
        >
          <Search className="size-4" /><span className="truncate">{t(isApprentice ? "Yevmiye ve ödemelerde ara…" : "Ara: müşteri, iş, tutar…")}</span>{!isApprentice && <kbd className="ml-auto hidden rounded-md border border-white/10 bg-black/10 px-1.5 py-0.5 text-[10px] font-medium lg:inline-block">Ctrl K</kbd>}
        </Button><div className="ml-auto flex shrink-0 items-center gap-1">
        {isUsta && mobileQuickAdd && path !== "/ayarlar" && <button type="button" className="hidden shell-web-quick-add" aria-label={t("Hızlı işlem ekle")} onClick={() => { haptic(); setAddOpen(true); }}><Plus className="size-5"/></button>}
        {isUsta && <VoiceCommandButton onSearch={(query) => { setSearchSeed(query); setSearchOpen(true); }}/ >}{isUsta && <NotificationCenter/>}
        {isApprentice ? <a href="#ayarlar" aria-label={t("Ayarlar")} className="inline-flex size-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent"><Settings className="size-5"/></a> : <Link to="/ayarlar" preload="intent" aria-label={t("Ayarlar")} title={t("Ayarlar")} className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground" aria-current={path === "/ayarlar" ? "page" : undefined}><Settings className="size-5"/></Link>}</div>
        <div className="hidden lg:block"><ShellMenu actions={shellPreferences} label={t("Tüm bölümler")} triggerClassName="shell-more-trigger" items={isApprentice ? apprenticeMenu : menuItems(false)}><MoreHorizontal className="size-5"/></ShellMenu></div></div>
        {activeJob && <div className="mt-2"><ActiveJobClock startedAt={String(activeJob.payload.started_at)}/></div>}
        {isUsta && businessProfile.profileError && <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100" role="status"><Building2 className="size-4 shrink-0"/><span className="min-w-0 flex-1">{businessProfile.profileError}</span>{businessProfile.profiles.length === 0 && <Button asChild size="sm" variant="secondary"><Link to="/ayarlar" preload="intent">Ayarları aç</Link></Button>}<Button type="button" size="sm" variant="ghost" onClick={() => void businessProfile.refreshProfiles()}>Yenile</Button></div>}
        {isUsta && businessProfile.isUsta && businessProfile.activeProfile && <div className="mt-2 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.045] px-3 py-2"><Building2 className="size-4 shrink-0 text-primary"/><label htmlFor="active-business-profile" className="sr-only">Etkin usta profili</label><select id="active-business-profile" value={businessProfile.activeProfileId ?? ""} onChange={(event) => businessProfile.switchProfile(event.target.value)} className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-foreground outline-none" aria-label="Etkin usta profili">{businessProfile.profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}{profile.is_default ? " · Varsayılan" : ""}{profile.is_archived ? " · Arşivli (yalnızca geçmiş)" : ""}</option>)}</select><span className="hidden text-[10px] text-muted-foreground sm:inline">Kayıt ve rapor kapsamı</span></div>}
        <div aria-hidden={isOnline && queuedWrites === 0} className={cn("overflow-hidden transition-[max-height,opacity,transform] duration-200 ease-out motion-reduce:transition-none", isOnline && queuedWrites === 0 ? "pointer-events-none max-h-0 -translate-y-2 opacity-0" : "max-h-10 translate-y-0 opacity-100")}>
          <div className={cn("mt-2 flex items-center gap-1.5 text-xs font-semibold", isOnline ? "text-warning" : "text-destructive")} role="status"><span className={cn("size-2 rounded-full", isOnline ? "bg-warning" : "animate-pulse bg-destructive")}/>{!isOnline ? "Çevrimdışı" : "Senkronizasyon bekliyor"}{queuedWrites > 0 && <> · <CloudUpload className="size-3.5"/>{queuedWrites} kayıt</>}</div>
        </div>
        <nav className="mt-3 hidden items-center gap-1 overflow-x-auto border-t border-white/10 pt-2 lg:flex" aria-label={t("Ana gezinme")}>{isApprentice ? APPRENTICE_NAV.map(item => <a key={item.section} href={`#${item.section}`} aria-current={apprenticeSection === item.section ? "page" : undefined} className={cn("glass-nav-item flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium", apprenticeSection === item.section ? "is-active text-primary" : "text-muted-foreground")}><item.icon className="size-4"/>{t(item.label)}</a>) : NAV.filter((item) => canUseModule(item.to)).map((item) => {
          const active = path.startsWith(item.to);
          const locked = !canUsePath(item.to);
            return <Link key={item.to} to={item.to} preload="intent" onClick={() => haptic(8)} aria-current={active ? "page" : undefined} className={cn("glass-nav-item flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium", active ? "is-active text-primary" : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground")}><item.icon className="size-4"/>{t(item.label)}{locked && <span className="text-[9px] font-bold text-primary">K</span>}</Link>;
        })}</nav>
      </header>

      <main
        className="app-workspace w-full min-w-0 flex-1 px-4 pb-32 pt-4"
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
        {showOpenJobs && openToday.length > 0 && <button type="button" onClick={() => { setShowOpenJobs(false); router.history.push("/isler"); }} className="mb-3 w-full rounded-xl border border-primary/30 bg-primary/10 p-3 text-left text-sm font-medium text-primary" role="status">Bugün {openToday.length} açık işiniz var · görmek için dokunun</button>}
        {(pull > 0 || refreshing) && (
          <div className="flex justify-center text-muted-foreground" style={{ height: refreshing ? 40 : pull }}>
            {refreshing ? <Loader2 className="mt-2 size-5 animate-spin" /> : <ArrowDown className={cn("mt-2 size-5 transition", pull >= 60 && "rotate-180 text-primary")} />}
          </div>
        )}
        {me.isLoading ? (
          <AppLoadingState variant={path === "/panel" ? "dashboard" : path.startsWith("/cari") || path === "/isler" || path === "/ekipman" ? "list" : "form"} />
        ) : me.data?.accessCheckError ? (
          <div role="alert" className="space-y-3 rounded-2xl border bg-card p-6 text-center"><h2 className="text-lg font-semibold">Hesap yetkisi doğrulanamadı</h2><p className="text-sm text-muted-foreground">Bağlantınızı kontrol edin. Kayıtlarınız değiştirilmedi.</p><Button onClick={() => void me.refetch()}>Yeniden dene</Button></div>
        ) : !isUsta && !isApprentice && !["/ayarlar", "/yevmiye"].includes(path) ? (
          <div className="rounded-2xl border bg-card p-6 text-center">
            <h2 className="text-lg font-semibold">{t("Bu bölüm çalışma alanı sahibine açık")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("Ekip hesabınızın izin verdiği bölümleri kullanabilirsiniz.")}</p>
          </div>
        ) : !canUseModule(path) ? (
          <div className="mx-auto max-w-md rounded-2xl border border-amber-500/25 bg-card p-6 text-center">
            <LockKeyhole className="mx-auto size-8 text-primary" />
            <h2 className="mt-3 text-lg font-semibold">{t("Bu bölüme erişiminiz kısıtlı")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("Bu bölüm hesabınız için yönetici tarafından kapatılmış. Erişim gerekiyorsa lütfen yetkili ile iletişime geçin.")}</p>
          </div>
        ) : (
          <div className="app-page-enter min-w-0">
            <StableRouteOutlet />
          </div>
        )}
      </main>

      {showScrollTop && <Button type="button" variant="secondary" size="icon" aria-label={t("Yukarı çık")} onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })} className="fixed bottom-[calc(10rem+env(safe-area-inset-bottom))] right-4 z-30 size-11 rounded-full border bg-background/90 shadow-lg backdrop-blur transition duration-200 hover:-translate-y-0.5"><ArrowUp className="size-4"/></Button>}

      {isUsta && mobileQuickAdd && path !== "/ayarlar" && <div className="speed-dial fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-[max(1.25rem,calc(50%-18rem+1.25rem))] z-40 lg:bottom-5">
        {quickMenuOpen && <><button type="button" aria-label="Hızlı menüyü kapat" className="speed-dial-backdrop fixed inset-0 -z-10" onClick={() => setQuickMenuOpen(false)}/><div className="speed-dial-actions absolute bottom-[4.4rem] right-0 flex w-52 flex-col gap-2">
          {canUseModule("/yevmiye") && <button type="button" onClick={() => { haptic.light(); setQuickMenuOpen(false); void router.navigate({ to: "/yevmiye", search: { quick: "payroll" } }); }} className="speed-dial-item"><CalendarDays className="size-4"/>Yevmiye ekle</button>}
          {canUseModule("/yevmiye") && <button type="button" onClick={() => { haptic.light(); setQuickMenuOpen(false); void router.navigate({ to: "/yevmiye", search: { quick: "advance" } }); }} className="speed-dial-item"><HandCoins className="size-4"/>Avans ekle</button>}
          {canUseModule("/isler") && <button type="button" onClick={() => { haptic.light(); setQuickMenuOpen(false); window.dispatchEvent(new Event("saha-request-job-form")); }} className="speed-dial-item"><HardHat className="size-4"/>Yeni iş başlat</button>}
          {canUseModule("/cari") && <button type="button" onClick={() => { haptic.light(); setQuickMenuOpen(false); setQuickAddKind("customer"); setAddOpen(true); }} className="speed-dial-item"><UserPlus className="size-4"/>Yeni müşteri</button>}
          {canUseModule("/cari") && <button type="button" onClick={() => { haptic.light(); setQuickMenuOpen(false); setQuickAddKind("tx"); setAddOpen(true); }} className="speed-dial-item"><HandCoins className="size-4"/>Tahsilat ekle</button>}
          {canUseModule("/giderler") && <button type="button" onClick={() => { haptic.light(); setQuickMenuOpen(false); setQuickAddKind("expense"); setAddOpen(true); }} className="speed-dial-item"><Receipt className="size-4"/>Gider kaydet</button>}
        </div></>}
        <Button aria-label={path.startsWith("/cari") ? "Yeni müşteri ekle" : quickMenuOpen ? "Hızlı işlemleri kapat" : "Hızlı işlemler"} aria-haspopup="dialog" aria-expanded={path.startsWith("/cari") ? addOpen : quickMenuOpen} onClick={() => {
          haptic.light();
          if (path.startsWith("/cari")) {
            setQuickAddKind("customer");
            setAddOpen(true);
            return;
          }
          setQuickMenuOpen((open) => !open);
        }} className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg transition-transform duration-300 active:scale-95"><Plus className={`size-6 transition-transform duration-300 ${quickMenuOpen ? "rotate-45" : ""}`} /></Button>
      </div>}

      {isApprentice ? <nav className={cn("mobile-glass-dock safe-bottom fixed inset-x-3 bottom-[calc(.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl rounded-2xl border bg-background/90 p-1.5 shadow-2xl backdrop-blur-xl lg:hidden", keyboardOpen && "translate-y-full pointer-events-none")} aria-label={t("Ana gezinme")}>
        <div className="mx-auto grid max-w-xl grid-cols-5">
          {APPRENTICE_NAV.map(item => <a key={item.section} href={`#${item.section}`} aria-current={apprenticeSection === item.section ? "page" : undefined}
            className={cn("glass-nav-item relative flex min-w-0 flex-col items-center gap-1 py-3 text-[11px] font-medium", apprenticeSection === item.section ? "is-active text-primary" : "text-muted-foreground")}>
            <item.icon className="size-5"/>{t(item.label)}</a>)}
          <ShellMenu actions={shellPreferences} label={t("Tüm bölümler")} triggerClassName="flex min-h-16 flex-col items-center justify-center gap-1 rounded-none px-2 text-[11px] font-medium text-muted-foreground" items={apprenticeMenu}>
            <Menu className="size-5"/><span>{t("Menü")}</span>
          </ShellMenu>
        </div>
      </nav> : <nav className={cn("mobile-glass-dock safe-bottom fixed inset-x-3 bottom-[calc(.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl rounded-2xl border bg-background/90 p-1.5 shadow-2xl backdrop-blur-xl transition-transform duration-200 lg:hidden", keyboardOpen && "translate-y-full pointer-events-none")} style={{ "--dock-active-index": `${Math.max(0, mobileNav.filter((target) => canUseModule(target)).findIndex((target) => path.startsWith(target))) * (100 / 6)}%` } as React.CSSProperties}>
        <span className="dock-active-indicator" aria-hidden="true" />
        <div className="mx-auto grid max-w-xl grid-cols-6">
          {mobileNav.filter((target) => canUseModule(target)).map((target) => {
            const n = MOBILE_NAV_OPTIONS.find((item) => item.to === target)!;
            const active = path.startsWith(n.to);
            const locked = !canUsePath(n.to);
            return <Link
                key={n.to}
                to={n.to}
                preload="intent"
                onClick={() => haptic(8)}
                aria-current={active ? "page" : undefined}
                onPointerDown={() => { longPressTimer.current = window.setTimeout(() => { setLongPressedPath(target); haptic.light(); if (longPressHintTimer.current !== null) window.clearTimeout(longPressHintTimer.current); longPressHintTimer.current = window.setTimeout(() => setLongPressedPath(null), 1100); }, 350); }}
                onPointerUp={() => { if (longPressTimer.current !== null) window.clearTimeout(longPressTimer.current); }}
                onPointerCancel={() => { if (longPressTimer.current !== null) window.clearTimeout(longPressTimer.current); }}
                onPointerLeave={() => { if (longPressTimer.current !== null) window.clearTimeout(longPressTimer.current); }}
                className={cn("glass-nav-item relative flex min-w-0 flex-col items-center gap-1 py-3 text-[11px] font-medium", active ? "is-active text-primary" : "text-muted-foreground")}
              >
                {longPressedPath === target && <span className="pointer-events-none absolute -top-8 z-50 whitespace-nowrap rounded-lg border bg-popover px-2 py-1 text-[10px] font-semibold text-popover-foreground shadow-lg">{t(n.label)}</span>}
                <span className="relative"><n.icon className="size-5" />{locked && <span className="absolute -right-2 -top-1 rounded-full bg-primary px-1 text-[7px] font-bold text-primary-foreground">K</span>}</span>
                {t(n.label)}
                {n.to === "/isler" && openToday.length > 0 && <span className="absolute right-1/4 top-1 min-w-4 rounded-full bg-primary px-1 text-center text-[9px] leading-4 text-primary-foreground" aria-label={`${openToday.length} açık iş`}>{openToday.length}</span>}
              </Link>;

          })}
          <ShellMenu actions={shellPreferences} label={t("Tüm bölümler")} triggerClassName="flex min-h-16 flex-col items-center justify-center gap-1 rounded-none px-2 text-[11px] font-medium text-muted-foreground" items={menuItems(true)}>
            <Menu className="size-5" aria-hidden="true"/><span>Menü</span>
          </ShellMenu>
        </div>
      </nav>}

      {isUsta && <GlobalSearch open={searchOpen} initialQuery={searchSeed} visible={{ customers: canUseModule("/cari"), jobs: canUseModule("/isler"), equipment: canUseModule("/ekipman"), transactions: canUseModule("/cari"), expenses: canUseModule("/giderler") }} onOpenChange={handleSearchOpenChange} onPick={(id) => router.history.push(`/cari/${encodeURIComponent(id)}`)} />}
      {isUsta && addOpen && <Suspense fallback={<div role="status" className="fixed bottom-24 right-4 z-50 rounded-xl bg-card p-3 shadow-lg">Form yükleniyor…</div>}><QuickAdd open={addOpen} initialKind={quickAddKind} allowed={{ customer: canUseModule("/cari"), tx: canUseModule("/cari"), expense: canUseModule("/giderler") }} onOpenChange={handleQuickAddOpenChange} /></Suspense>}
      {me.data && <DeviceLock user={me.data.id} />}
    </div>
  );
}
