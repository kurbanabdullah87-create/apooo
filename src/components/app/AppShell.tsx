import { useWorkBreak } from "@/core/breaks";
import { Link, Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Receipt,
  Settings,
  Plus,
  Search,
  Loader2,
  ArrowDown,
  ArrowUp,
  HardHat,
  CalendarDays,
  Wrench,
  CalendarClock,
  Cloud,
  CloudUpload,
  Landmark,
  Coins,
  HandCoins,
  Building2,
  MoreHorizontal,
  Menu,
  Calculator,
  ShoppingCart,
  ClipboardList,
  Eye,
  EyeOff,
  LockKeyhole,
  Sparkles,
  Palette,
  Waves,
  CircleOff,
  Boxes,
  HeartPulse,
  BookOpen,
  Columns3,
  Truck,
  Map,
  FileText,
} from "lucide-react";
import { FEATURE_NAV } from "@/lib/app-navigation";
import { Button } from "@/components/ui/button";
import { DeviceLock } from "./DeviceLock";
import { useEffect } from "react";
import { flushQueue, pendingCount } from "@/lib/offline";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptic";
import { useMe } from "@/hooks/use-me";
import { clearClientStorage, userCacheKey } from "@/lib/security/appGuard";
import { GlobalSearch } from "./GlobalSearch";
import { QuickAdd } from "./QuickAdd";
import { useAppointmentReminders, useDebtReminders, usePlanReminders } from "@/lib/reminders";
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
import { getMotion, setMotion, initializeMotion, type MotionMode } from "@/lib/motion";
import { APP_NAME } from "@/config/app";
import { useLanguage } from "@/lib/language";
import { clear as clearIdb } from "idb-keyval";
import { clearBankKeyCache } from "@/lib/bank";
import { AppLoadingState } from "@/components/app/AppLoadingState";

const NAV = [
  { to: "/isler", label: "İşler", icon: HardHat },
  { to: "/cari", label: "Cari", icon: Users },
  { to: "/yevmiye", label: "Yevmiye", icon: CalendarDays },
  { to: "/ekipman", label: "Ekipman", icon: Wrench },
  { to: "/doviz", label: "Döviz", icon: Coins },
  { to: "/yapay-zeka", label: "Yapay Zeka", icon: Sparkles },
  { to: "/panel", label: "Panel", icon: LayoutDashboard },
] as const;

const MOBILE_NAV_OPTIONS = [
  { to: "/panel", label: "Panel", icon: LayoutDashboard },
  { to: "/isler", label: "İşler", icon: HardHat },
  { to: "/cari", label: "Cari", icon: Users },
  { to: "/yevmiye", label: "Yevmiye", icon: CalendarDays },
  { to: "/ekipman", label: "Ekipman", icon: Wrench },
  { to: "/doviz", label: "Döviz", icon: Coins },
  { to: "/randevu", label: "Randevular", icon: CalendarClock },
  { to: "/rapor", label: "Rapor", icon: ClipboardList },
  { to: "/banka", label: "Kasa & Para Akışı", icon: Landmark },
  { to: "/giderler", label: "Giderler", icon: Receipt },
  { to: "/hava", label: "Hava", icon: Cloud },
  { to: "/borc", label: "Borç", icon: HandCoins },
  { to: "/ayarlar", label: "Ayarlar", icon: Settings },
  { to: "/alim", label: "Alım & stok", icon: ShoppingCart },
  { to: "/puantaj", label: "Puantaj", icon: ClipboardList },
  { to: "/hesaplayici", label: "Maliyet", icon: Calculator },
  { to: "/yapay-zeka", label: "Yapay Zeka", icon: Sparkles },
] as const;
type MobileNavPath = (typeof MOBILE_NAV_OPTIONS)[number]["to"];
type ToolbarPosition = "top" | "bottom" | "left" | "right";
const DEFAULT_MOBILE_NAV: MobileNavPath[] = ["/panel", "/isler", "/cari", "/yevmiye", "/ekipman"];
const featureIcons = {
  "/atolye": Wrench,
  "/metraj": Calculator,
  "/gunluk": BookOpen,
  "/plan": Columns3,
  "/tedarikci": Truck,
  "/rota": Map,
  "/sozlesme": FileText,
};
const featureMenu = FEATURE_NAV.map((item) => ({ ...item, icon: featureIcons[item.to] }));
const StableRouteOutlet = memo(function StableRouteOutlet() {
  return <Outlet />;
});
function closeShellMenu(event: MouseEvent<HTMLAnchorElement>) {
  const details = event.currentTarget.closest("details");
  if (details) details.open = false;
}
function ShellMenu({
  label,
  items,
  children,
  triggerClassName = "",
  contentClassName = "",
}: {
  label: string;
  items: Array<{
    to: string;
    label: string;
    icon: typeof MoreHorizontal;
    locked?: boolean;
    category?: string;
    description?: string;
  }>;
  children: ReactNode;
  triggerClassName?: string;
  contentClassName?: string;
}) {
  const { t } = useLanguage();
  return (
    <details className="relative">
      <summary
        aria-label={label}
        className={cn(
          "list-none cursor-pointer [&::-webkit-details-marker]:hidden",
          triggerClassName,
        )}
      >
        {children}
      </summary>
      <div
        role="menu"
        className={cn(
          "absolute right-0 top-full z-[70] mt-2 min-w-52 overflow-y-auto rounded-xl border bg-popover p-1 text-popover-foreground shadow-xl",
          contentClassName,
        )}
      >
        {items
          .filter((item) => !item.category)
          .map((item) => (
            <Link
              key={item.to}
              to={item.to}
              preload={false}
              role="menuitem"
              onClick={closeShellMenu}
              className="flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-accent focus:bg-accent"
            >
              <item.icon className="size-4" />
              {item.label}
              {item.locked && (
                <span className="ml-auto text-[9px] font-bold text-primary">KISITLI</span>
              )}
            </Link>
          ))}
        {["Para", "İş", "Ekip", "Araçlar"]
          .filter((category) => items.some((item) => item.category === category))
          .map((category) => (
            <section key={category} className="border-t px-1 py-2">
              <h3 className="px-2 pb-2 text-xs font-semibold text-muted-foreground">
                {t(category)}
              </h3>
              <div className="grid grid-cols-2 gap-1">
                {items
                  .filter((item) => item.category === category)
                  .map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      preload={false}
                      role="menuitem"
                      onClick={closeShellMenu}
                      className="flex min-h-16 flex-col items-start gap-1 rounded-lg px-2 py-2 text-xs hover:bg-accent focus:bg-accent"
                    >
                      <item.icon className="size-4 text-primary" />
                      <span className="font-semibold">{item.label}</span>
                      {item.description && (
                        <span className="text-[10px] text-muted-foreground">
                          {t(item.description)}
                        </span>
                      )}
                    </Link>
                  ))}
              </div>
            </section>
          ))}
      </div>
    </details>
  );
}
function readMobileNav(): MobileNavPath[] {
  try {
    const saved = localStorage.getItem("saha-mobile-nav")?.split("|") ?? [];
    const valid = saved.filter((path): path is MobileNavPath =>
      MOBILE_NAV_OPTIONS.some((item) => item.to === path),
    );
    return valid.length === 5 ? valid : [...DEFAULT_MOBILE_NAV];
  } catch {
    return [...DEFAULT_MOBILE_NAV];
  }
}

const ROUTE_MODULES: Record<string, string> = {
  "/panel": "panel",
  "/isler": "isler",
  "/cari": "cari",
  "/yevmiye": "yevmiye",
  "/giderler": "giderler",
  "/ayarlar": "ayarlar",
  "/banka": "banka",
  "/borc": "borc",
  "/randevu": "randevu",
  "/ekipman": "ekipman",
  "/doviz": "doviz",
  "/rapor": "rapor",
  "/alim": "alim",
  "/puantaj": "puantaj",
  "/hava": "hava",
  "/hesaplayici": "hesaplayici",
  "/yapay-zeka": "yapay-zeka",
  "/metraj": "metraj",
  "/gunluk": "gunluk",
  "/plan": "plan",
  "/tedarikci": "tedarikci",
  "/rota": "rota",
  "/sozlesme": "sozlesme",
};
const moduleForPath = (path: string) =>
  Object.entries(ROUTE_MODULES).find(
    ([route]) => path === route || path.startsWith(`${route}/`),
  )?.[1];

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
    const closeOnOutsideTap = (event: PointerEvent) => {
      if (event.target instanceof Node && !pillRef.current?.contains(event.target))
        setExpanded(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideTap);
    return () => document.removeEventListener("pointerdown", closeOnOutsideTap);
  }, [expanded]);
  const seconds = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return (
    <div ref={pillRef} className={`live-activity-pill ${expanded ? "is-expanded" : ""}`}>
      <button
        type="button"
        className="inline-flex items-center gap-2"
        aria-expanded={expanded}
        aria-label={`Aktif iş süresi ${time}`}
        onClick={() => {
          haptic.light();
          setExpanded((value) => !value);
        }}
      >
        <span className="live-activity-dot" />
        <span className="hidden sm:inline">Aktif iş</span>
        <span className="num" role="timer">
          {time}
        </span>
        <span aria-hidden="true">{expanded ? "−" : "+"}</span>
      </button>
      {expanded && (
        <Link
          to="/isler"
          preload={false}
          className="live-activity-detail"
          onClick={() => setExpanded(false)}
        >
          Açık işe git <span aria-hidden="true">→</span>
        </Link>
      )}
    </div>
  );
}

export function AppShell() {
  const router = useRouter();
  const { t } = useLanguage();
  const withoutComponents =
    typeof window === "undefined"
      ? []
      : (new URLSearchParams(window.location.search).get("without") ?? "").split(",");
  const without = (component: string) => withoutComponents.includes(component);
  const minimalShell = without("MinimalShell");
  const path = useRouterState({ select: (s) => s.location.pathname });
  const me = useMe();
  useWorkBreak(me.data?.id);
  const appBranding = useAppBranding();
  const appLogo = appBranding.data || defaultBrandMark;
  const businessProfile = useBusinessProfile();
  const qc = useQueryClient();
  const [searchOpen, setSearchOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [queuedWrites, setQueuedWrites] = useState(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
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
    } catch {
      return (
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("embedded") === "1"
      );
    }
  });
  const [privacyMode, setPrivacyMode] = useState(() => {
    try {
      return sessionStorage.getItem("saha-privacy-mode") === "true";
    } catch {
      return false;
    }
  });
  const [usageTrackingEnabled, setUsageTrackingEnabled] = useState(() => {
    try {
      return localStorage.getItem("saha-usage-tracking-enabled") !== "false";
    } catch {
      return false;
    }
  });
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
    const update = () => {
      setShowScrollTop(window.scrollY > 720);
      setIsScrolled(window.scrollY > 12);
    };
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
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);
  useEffect(() => {
    const openQuickAdd = () => {
      setQuickMenuOpen(true);
    };
    window.addEventListener("saha-open-quick-add", openQuickAdd);
    return () => window.removeEventListener("saha-open-quick-add", openQuickAdd);
  }, []);
  useEffect(() => {
    const update = (event: Event) =>
      setUsageTrackingEnabled(Boolean((event as CustomEvent<boolean>).detail));
    window.addEventListener("saha-usage-tracking", update);
    return () => window.removeEventListener("saha-usage-tracking", update);
  }, []);
  useEffect(
    () => () => {
      if (longPressTimer.current !== null) window.clearTimeout(longPressTimer.current);
      if (longPressHintTimer.current !== null) window.clearTimeout(longPressHintTimer.current);
    },
    [],
  );
  // Keep route shells light: loading every large record set on every screen
  // starves the main thread when a drawer or input is opened.
  const jobs = useRecords(
    "job",
    !minimalShell && ["/panel", "/isler", "/yevmiye"].some((prefix) => path.startsWith(prefix)),
  );
  const settings = useRecords("settings", !minimalShell && path === "/ayarlar");
  const [mobileNav, setMobileNav] = useState<MobileNavPath[]>(readMobileNav);
  const [toolbarPosition, setToolbarPosition] = useState<ToolbarPosition>(() => {
    try {
      const value = localStorage.getItem("saha-toolbar-position");
      return value === "bottom" || value === "left" || value === "right" ? value : "top";
    } catch {
      return "top";
    }
  });
  const [mobileQuickAdd, setMobileQuickAdd] = useState(() => {
    try {
      return localStorage.getItem("saha-mobile-quick-add") !== "false";
    } catch {
      return true;
    }
  });
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [quickAddKind, setQuickAddKind] = useState<"customer" | "tx" | "expense" | null>(null);
  const handleQuickAddOpenChange = useCallback((open: boolean) => {
    setAddOpen(open);
    if (!open) setQuickAddKind(null);
  }, []);
  const customers = useCustomers(
    !minimalShell && ["/panel", "/isler", "/cari"].some((prefix) => path.startsWith(prefix)),
  );
  const openToday = useMemo(() => {
    if (minimalShell) return [];
    const today = new Date().toLocaleDateString("sv-SE");
    return (jobs.data ?? []).filter(
      (job) =>
        job.payload.date === today &&
        job.payload.status !== "Tamamlandı" &&
        job.payload.status !== "İptal",
    );
  }, [jobs.data, minimalShell]);
  const activeJob = useMemo(
    () =>
      (jobs.data ?? [])
        .filter((job) => Boolean(job.payload.started_at) && job.payload.status !== "Tamamlandı")
        .sort((a, b) =>
          String(b.payload.started_at).localeCompare(String(a.payload.started_at)),
        )[0],
    [jobs.data, minimalShell],
  );

  useEffect(() => {
    if (minimalShell) return;
    const preference = settings.data?.find(
      (row) => row.payload.key === "navigation-preferences",
    )?.payload;
    if (typeof preference?.mobile_nav === "string") {
      const valid = preference.mobile_nav
        .split("|")
        .filter((path): path is MobileNavPath =>
          MOBILE_NAV_OPTIONS.some((item) => item.to === path),
        );
      if (valid.length === 5) {
        const serialized = valid.join("|");
        setMobileNav((current) => (current.join("|") === serialized ? current : valid));
        try {
          localStorage.setItem("saha-mobile-nav", serialized);
        } catch {
          /* Device cache is optional. */
        }
      }
    }
    if (typeof preference?.quick_add_visible === "boolean") {
      setMobileQuickAdd(preference.quick_add_visible);
      try {
        localStorage.setItem("saha-mobile-quick-add", String(preference.quick_add_visible));
      } catch {
        /* Device cache is optional. */
      }
    }
    if (
      preference?.toolbar_position === "top" ||
      preference?.toolbar_position === "bottom" ||
      preference?.toolbar_position === "left" ||
      preference?.toolbar_position === "right"
    ) {
      setToolbarPosition(preference.toolbar_position);
      try {
        localStorage.setItem("saha-toolbar-position", preference.toolbar_position);
      } catch {
        /* Device cache is optional. */
      }
    }
  }, [settings.data, minimalShell]);

  useEffect(() => {
    const update = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.privacyMode = String(privacyMode);
    try {
      sessionStorage.setItem("saha-privacy-mode", String(privacyMode));
    } catch {
      /* Privacy masking still works for this session. */
    }
  }, [privacyMode]);
  useEffect(() => {
    document.body.dataset.route = path.replace(/^\//, "") || "panel";
    try {
      document.documentElement.dataset.theme = localStorage.getItem("saha-theme") ?? "ocean";
    } catch {
      /* use default theme */
    }
    try {
      const root = document.documentElement;
      const storedTheme =
        localStorage.getItem("app_theme") ?? localStorage.getItem("saha-app-mode");
      root.dataset.appTheme =
        storedTheme === "emerald" || storedTheme === "soft-light" ? storedTheme : "obsidian";
      root.dataset.appMode = root.dataset.appTheme === "soft-light" ? "light" : "dark";
      initializeMotion();
    } catch {
      document.documentElement.dataset.appMode = "dark";
    }
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColor)
      themeColor.content =
        getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() ||
        "#4fd1b5";
  }, [path]);
  const isUsta = me.data?.isUsta ?? false;
  const canUseModule = (target: string) => {
    const module = moduleForPath(target);
    return !module || me.data?.canUseModule(module) !== false;
  };
  const canUsePath = (target: string) => canUseModule(target);
  const openAppointments = useCallback(() => {
    router.history.push("/randevu");
  }, [router]);
  const openDebts = useCallback(() => {
    router.history.push("/borc");
  }, [router]);
  useAppointmentReminders(
    !minimalShell && isUsta && me.data?.canUseFeature("randevu") === true,
    openAppointments,
  );
  useDebtReminders(
    !minimalShell && isUsta && me.data?.canUseFeature("taksitler") === true,
    openDebts,
  );
  usePlanReminders(!minimalShell && isUsta);
  useEffect(() => {
    if (minimalShell) return;
    const sync = () => void flushQueue();
    const refresh = (event: Event) => {
      const tables = new Set((event as CustomEvent<string[]>).detail ?? []);
      const queryKeys = [
        ...(tables.has("customers") ? [["customers"]] : []),
        ...(tables.has("transactions") ? [["transactions"]] : []),
        ...(tables.has("expenses") ? [["expenses"]] : []),
        ...(tables.has("work_records") ? [["work"]] : []),
        ...(tables.has("message_templates") ? [["templates"]] : []),
      ];
      for (const queryKey of queryKeys) void qc.invalidateQueries({ queryKey });
    };
    window.addEventListener("online", sync);
    window.addEventListener("saha-synced", refresh);
    if (me.data?.id) sync();
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("saha-synced", refresh);
    };
  }, [me.data?.id, qc, minimalShell]);
  useEffect(() => {
    if (minimalShell) return;
    let active = true;
    const update = () =>
      void pendingCount()
        .then((n) => {
          if (active) setQueuedWrites(n);
        })
        .catch(() => {});
    update();
    window.addEventListener("saha-queue", update);
    window.addEventListener("saha-synced", update);
    window.addEventListener("online", update);
    return () => {
      active = false;
      window.removeEventListener("saha-queue", update);
      window.removeEventListener("saha-synced", update);
      window.removeEventListener("online", update);
    };
  }, [me.data?.id, minimalShell]);

  useEffect(() => {
    const onNavigate = (event: Event) => {
      const to = (event as CustomEvent<unknown>).detail;
      if (typeof to === "string" && to.startsWith("/") && !to.startsWith("//"))
        router.history.push(to);
    };
    const onPanel = () => router.history.push("/panel");
    const onSearch = (event: Event) => {
      setSearchSeed(String((event as CustomEvent<string>).detail ?? "").trim());
      setSearchOpen(true);
    };
    const onJob = () => router.history.push("/isler?action=new");
    const onKeys = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLocaleLowerCase("en-US");
      if (key === "k") {
        event.preventDefault();
        setSearchOpen(true);
      } else if (key === "n") {
        event.preventDefault();
        onJob();
      } else if (key === "/") {
        event.preventDefault();
        toast.info("Kısayollar: Ctrl+N yeni iş · Ctrl+K ara · Ctrl+/ yardım");
      }
    };
    window.addEventListener("saha-navigate", onNavigate);
    window.addEventListener("saha-open-panel", onPanel);
    window.addEventListener("saha-open-search", onSearch);
    window.addEventListener("saha-request-job-form", onJob);
    window.addEventListener("keydown", onKeys);
    return () => {
      window.removeEventListener("saha-navigate", onNavigate);
      window.removeEventListener("saha-open-panel", onPanel);
      window.removeEventListener("saha-open-search", onSearch);
      window.removeEventListener("saha-request-job-form", onJob);
      window.removeEventListener("keydown", onKeys);
    };
  }, [router]);

  useEffect(() => {
    if (!isUsta || openToday.length === 0) return;
    setShowOpenJobs(true);
    const timer = window.setTimeout(() => setShowOpenJobs(false), 3000);
    return () => window.clearTimeout(timer);
  }, [isUsta, me.data?.id, openToday.length]);

  useEffect(() => {
    const pageName: Record<string, string> = {
      "/panel": "Panel",
      "/isler": "İşler",
      "/cari": "Cari",
      "/yevmiye": "Yevmiye",
      "/ekipman": "Ekipman",
      "/doviz": "Döviz",
      "/randevu": "Randevular",
      "/banka": "Kasa & Para Akışı",
    };
    const base = `${pageName[path] ?? "Panel"} — ${APP_NAME}`;
    if (!activeJob) {
      document.title = base;
      return;
    }
    const tick = () => {
      const seconds = Math.max(
        0,
        Math.floor((Date.now() - Date.parse(String(activeJob.payload.started_at))) / 1000),
      );
      const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map((part) => String(part).padStart(2, "0"))
        .join(":");
      const customerName = customers.data?.find(
        (customer) => customer.id === activeJob.payload.customer_id,
      )?.name;
      document.title = `▶ ${time} · ${customerName || String(activeJob.payload.title ?? "Aktif iş")}`;
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [path, activeJob, customers.data]);

  useEffect(() => {
    if (!usageTrackingEnabled) return;
    const userId = me.data?.id ?? "guest";
    const pathKey = userCacheKey(userId, "usage");
    const legacyPathKey = `saha-usage:${userId}`;
    let previousPath = path;
    let enteredAt = Date.now();
    const recordTime = () => {
      const elapsed = Math.max(0, Math.min(4 * 60 * 60_000, Date.now() - enteredAt));
      try {
        const usage = JSON.parse(
          localStorage.getItem(pathKey) ?? localStorage.getItem(legacyPathKey) ?? "{}",
        ) as Record<string, number>;
        usage[previousPath] = (Number(usage[previousPath]) || 0) + elapsed;
        localStorage.setItem(pathKey, JSON.stringify(usage));
      } catch {
        /* local-only usage analytics are optional */
      }
      previousPath = path;
      enteredAt = Date.now();
    };
    recordTime();
    return () => {
      try {
        if (localStorage.getItem("saha-usage-tracking-enabled") === "false") return;
      } catch {
        return;
      }
      const elapsed = Math.max(0, Math.min(4 * 60 * 60_000, Date.now() - enteredAt));
      try {
        const usage = JSON.parse(
          localStorage.getItem(pathKey) ?? localStorage.getItem(legacyPathKey) ?? "{}",
        ) as Record<string, number>;
        usage[path] = (Number(usage[path]) || 0) + elapsed;
        localStorage.setItem(pathKey, JSON.stringify(usage));
      } catch {
        /* optional */
      }
    };
  }, [path, me.data?.id, usageTrackingEnabled]);

  useEffect(() => {
    try {
      document.documentElement.dataset.textScale =
        localStorage.getItem("saha-text-scale") ?? "normal";
      document.documentElement.dataset.highContrast = String(
        localStorage.getItem("saha-high-contrast") === "true",
      );
      document.documentElement.dataset.colorVision =
        localStorage.getItem("saha-color-vision") ??
        (localStorage.getItem("saha-colorblind") === "true" ? "deuteranopia" : "standard");
      document.documentElement.dataset.reach = String(
        localStorage.getItem("saha-bottom-actions") === "true",
      );
      document.documentElement.dataset.density = localStorage.getItem("saha-density") ?? "normal";
      document.documentElement.dataset.readableFont = String(
        localStorage.getItem("saha-readable-font") === "true",
      );
      document.documentElement.dataset.colorblind =
        localStorage.getItem("saha-colorblind") === "true" ? "true" : "false";
    } catch {
      /* accessibility preferences can fall back to browser defaults */
    }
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
        void supabase.auth.signOut({ scope: "local" }).finally(async () => {
          clearClientStorage();
          clearBankKeyCache(userId);
          qc.clear();
          await Promise.allSettled([clearIdb()]);
          toast.info("Güvenlik için oturum kapatıldı. Yeniden giriş yapın.");
        });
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
    return () => {
      window.clearInterval(timer);
    };
  }, [me.data?.id]);

  async function refresh() {
    setRefreshing(true);
    haptic();
    await qc.invalidateQueries();
    setRefreshing(false);
  }

  return (
    <div
      data-saha-shell
      data-embedded-app={embeddedApp ? "true" : undefined}
      className={cn(
        "relative mx-auto flex min-h-dvh w-full max-w-7xl flex-col overflow-x-clip",
        embeddedApp && "max-w-none",
      )}
    >
      <aside className="hidden" aria-label="Ana gezinme">
        <Link
          to="/panel"
          className="flex items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/[0.06]"
        >
          <img
            src={appLogo}
            alt=""
            className="size-10 rounded-2xl object-cover shadow-lg shadow-primary/20"
            onError={(event) => {
              event.currentTarget.src = defaultBrandMark;
            }}
          />
          <span className="min-w-0">
            <span className="block text-sm font-bold leading-tight tracking-tight">
              Yevmiye &amp; Finans
            </span>
            <span className="block text-[11px] text-muted-foreground">İş ve finans yönetimi</span>
          </span>
        </Link>
        <div className="mx-3 my-3 h-px bg-white/10" />
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
          Çalışma alanı
        </p>
        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Sayfalar">
          {NAV.filter((item) => item.to === "/yapay-zeka" || canUseModule(item.to)).map((item) => {
            const active = path.startsWith(item.to);
            const locked = !canUsePath(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                preload={false}
                onClick={() => haptic(8)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "glass-nav-item group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200",
                  active
                    ? "is-active text-primary"
                    : "text-muted-foreground hover:bg-white/[0.055] hover:text-foreground",
                )}
              >
                <item.icon className="size-[18px] shrink-0" />
                <span className="flex-1">{t(item.label)}</span>
                {locked && (
                  <span className="rounded-full border border-primary/20 px-2 py-0.5 text-[9px] font-bold text-primary">
                    KISITLI
                  </span>
                )}
                {item.to === "/isler" && openToday.length > 0 && (
                  <span className="min-w-5 rounded-full bg-primary/15 px-1.5 text-center text-[10px] font-bold leading-5 text-primary">
                    {openToday.length}
                  </span>
                )}
              </Link>
            );
          })}
          <div className="mx-3 my-3 h-px bg-white/10" />
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
            Araçlar
          </p>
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
          ]
            .filter((item) => canUseModule(item.to))
            .map((item) => {
              const active = path.startsWith(item.to);
              const locked = !canUsePath(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  preload={false}
                  onClick={() => haptic(8)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "glass-nav-item group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200",
                    active
                      ? "is-active text-primary"
                      : "text-muted-foreground hover:bg-white/[0.055] hover:text-foreground",
                  )}
                >
                  <item.icon className="size-[18px] shrink-0" />
                  <span className="flex-1">{t(item.label)}</span>
                  {locked && (
                    <span className="rounded-full border border-primary/20 px-2 py-0.5 text-[9px] font-bold text-primary">
                      KISITLI
                    </span>
                  )}
                </Link>
              );
            })}
        </nav>
        {isUsta && (
          <Button
            onClick={() => {
              haptic();
              setAddOpen(true);
            }}
            className="mt-3 h-12 w-full rounded-2xl shadow-lg shadow-primary/15"
          >
            <Plus />
            {t("Hızlı işlem ekle")}
          </Button>
        )}
        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-black/10 p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
            {me.data?.profile?.display_name?.slice(0, 1) || "U"}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">
              {me.data?.profile?.display_name || "Usta hesabı"}
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.65)]" />
              Çalışma alanı hazır
            </span>
          </span>
        </div>
      </aside>

      <header
        className={cn(
          "relative sticky top-0 z-[60] pointer-events-auto border-b bg-background/95 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur transition-[border-color,box-shadow] duration-[180ms]",
          isScrolled ? "border-border/85 shadow-md" : "border-border/30 shadow-none",
        )}
      >
        <div className="mb-2 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 rounded-lg text-[11px]"
            onClick={() => {
              const root = document.documentElement;
              const next =
                root.dataset.appTheme === "obsidian"
                  ? "emerald"
                  : root.dataset.appTheme === "emerald"
                    ? "soft-light"
                    : "obsidian";
              root.dataset.appTheme = next;
              root.dataset.appMode = next === "soft-light" ? "light" : "dark";
              localStorage.setItem("app_theme", next);
            }}
          >
            <Palette className="size-3.5" />
            Tema
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 rounded-lg text-[11px]"
            aria-label={`Hareket modu: ${motionMode === "full" ? "Tam" : motionMode === "subtle" ? "Sade" : "Kapalı"}`}
            aria-pressed={motionMode !== "off"}
            onClick={() => {
              const next: Record<MotionMode, MotionMode> = {
                full: "subtle",
                subtle: "off",
                off: "full",
              };
              const mode = next[motionMode];
              setMotion(mode);
              haptic.light();
              toast.success(
                `Hareket: ${mode === "full" ? "Tam" : mode === "subtle" ? "Sade" : "Kapalı"}`,
              );
            }}
          >
            {motionMode === "full" ? (
              <Sparkles className="size-3.5" />
            ) : motionMode === "subtle" ? (
              <Waves className="size-3.5" />
            ) : (
              <CircleOff className="size-3.5" />
            )}
            Hareket: {motionMode === "full" ? "Tam" : motionMode === "subtle" ? "Sade" : "Kapalı"}
          </Button>
        </div>
        <div
          className={cn(
            "flex flex-wrap items-center gap-1.5",
            !isOnline && "text-destructive",
            activeJob && "text-primary",
          )}
        >
          <Link
            to="/panel"
            className="mr-1 flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary/15"
            aria-label="Panele dön"
          >
            <img
              src={appLogo}
              alt=""
              className="size-full object-cover"
              onError={(event) => {
                event.currentTarget.src = defaultBrandMark;
              }}
            />
          </Link>
          <Button
            variant="ghost"
            onClick={() => setSearchOpen(true)}
            className="flex h-10 min-w-0 basis-36 flex-1 justify-start gap-3 rounded-xl px-3 text-sm text-muted-foreground hover:bg-white/[0.06] lg:basis-auto"
          >
            <Search className="size-4" />
            <span className="truncate">{t("Ara: müşteri, iş, tutar…")}</span>
            <kbd className="ml-auto hidden rounded-md border border-white/10 bg-black/10 px-1.5 py-0.5 text-[10px] font-medium lg:inline-block">
              Ctrl K
            </kbd>
          </Button>
          <div
            className={cn(
              "flex items-center gap-1",
              toolbarPosition === "top" && "ml-auto flex-wrap",
              toolbarPosition === "bottom" &&
                "fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-[55] -translate-x-1/2 rounded-2xl border bg-background/95 p-1.5 shadow-xl backdrop-blur lg:bottom-4",
              toolbarPosition === "left" &&
                "fixed left-2 top-1/2 z-[55] max-h-[80dvh] -translate-y-1/2 flex-col overflow-y-auto rounded-2xl border bg-background/95 p-1.5 shadow-xl backdrop-blur",
              toolbarPosition === "right" &&
                "fixed right-2 top-1/2 z-[55] max-h-[80dvh] -translate-y-1/2 flex-col overflow-y-auto rounded-2xl border bg-background/95 p-1.5 shadow-xl backdrop-blur",
            )}
          >
            {activeJob && <ActiveJobClock startedAt={String(activeJob.payload.started_at)} />}
            {isUsta && !minimalShell && !without("VoiceCommandButton") && (
              <VoiceCommandButton
                onSearch={(query) => {
                  setSearchSeed(query);
                  setSearchOpen(true);
                }}
              />
            )}
            {isUsta && !minimalShell && !without("NotificationCenter") && <NotificationCenter />}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title={privacyMode ? "Gizlilik modunu kapat" : "Gizlilik modunu aç"}
              aria-label={privacyMode ? "Gizlilik modunu kapat" : "Gizlilik modunu aç"}
              aria-pressed={privacyMode}
              onClick={() => setPrivacyMode((current) => !current)}
            >
              {privacyMode ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </Button>
            <Link
              to="/ayarlar"
              aria-label="Ayarlar"
              title="Ayarlar"
              className="inline-flex size-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-white/[0.07]"
            >
              <Settings className="size-4" />
            </Link>
            <ShellMenu
              label="Diğer bölümler"
              triggerClassName="inline-flex size-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-white/[0.07]"
              contentClassName="max-h-[min(70dvh,32rem)]"
              items={[
                { to: "/yapay-zeka", label: "Yapay Zeka", icon: Sparkles },
                ...(isUsta
                  ? [
                      { to: "/alim", label: "Alım ve stok", icon: ShoppingCart },
                      { to: "/teklif", label: "Teklif ve Proforma", icon: ClipboardList },
                      { to: "/stok", label: "Malzeme ve Stok", icon: Boxes },
                      { to: "/garanti", label: "Garanti ve Servis", icon: Wrench },
                      { to: "/saglik", label: "Finansal Sağlık", icon: HeartPulse },
                      { to: "/tekrarlayan", label: "Tekrarlayan İşlemler", icon: CalendarClock },
                      { to: "/rapor", label: "Raporlar", icon: ClipboardList },
                      { to: "/hesaplayici", label: "Maliyet hesaplayıcı", icon: Calculator },
                      { to: "/puantaj", label: "Puantaj", icon: CalendarDays },
                      { to: "/ekipman", label: "Ekipman", icon: Wrench },
                      { to: "/doviz", label: "Döviz", icon: Coins },
                      { to: "/giderler", label: "Giderler", icon: Receipt },
                      { to: "/banka", label: "Kasa & Para Akışı", icon: Landmark },
                      { to: "/borc", label: "Taksitler", icon: HandCoins },
                      { to: "/randevu", label: "Randevular", icon: CalendarClock },
                      { to: "/hava", label: "Hava durumu", icon: Cloud },

                      ...featureMenu,
                    ]
                  : []),
              ]
                .filter((item) => item.to === "/yapay-zeka" || (isUsta && canUseModule(item.to)))
                .map((item) => ({ ...item, label: t(item.label), locked: !canUsePath(item.to) }))}
            >
              <MoreHorizontal className="size-4" />
            </ShellMenu>
          </div>
        </div>
        {isUsta && businessProfile.profileError && (
          <div
            className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
            role="status"
          >
            <Building2 className="size-4 shrink-0" />
            <span className="min-w-0 flex-1">{businessProfile.profileError}</span>
            {businessProfile.profiles.length === 0 && (
              <Button asChild size="sm" variant="secondary">
                <Link to="/ayarlar" preload={false}>
                  Ayarları aç
                </Link>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => void businessProfile.refreshProfiles()}
            >
              Yenile
            </Button>
          </div>
        )}
        {isUsta && businessProfile.isUsta && businessProfile.activeProfile && (
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.045] px-3 py-2">
            <Building2 className="size-4 shrink-0 text-primary" />
            <label htmlFor="active-business-profile" className="sr-only">
              Etkin usta profili
            </label>
            <select
              id="active-business-profile"
              value={businessProfile.activeProfileId ?? ""}
              onChange={(event) => businessProfile.switchProfile(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-foreground outline-none"
              aria-label="Etkin usta profili"
            >
              {businessProfile.profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name}
                  {profile.is_default ? " · Varsayılan" : ""}
                  {profile.is_archived ? " · Arşivli (yalnızca geçmiş)" : ""}
                </option>
              ))}
            </select>
            <span className="hidden text-[10px] text-muted-foreground sm:inline">
              Kayıt ve rapor kapsamı
            </span>
          </div>
        )}
        <div
          aria-hidden={isOnline && queuedWrites === 0}
          className={cn(
            "overflow-hidden transition-[max-height,opacity,transform] duration-200 ease-out motion-reduce:transition-none",
            isOnline && queuedWrites === 0
              ? "pointer-events-none max-h-0 -translate-y-2 opacity-0"
              : "max-h-10 translate-y-0 opacity-100",
          )}
        >
          <div
            className={cn(
              "mt-2 flex items-center gap-1.5 text-xs font-semibold",
              isOnline ? "text-warning" : "text-destructive",
            )}
            role="status"
          >
            <span
              className={cn(
                "size-2 rounded-full",
                isOnline ? "bg-warning" : "animate-pulse bg-destructive",
              )}
            />
            {!isOnline ? "Çevrimdışı" : "Senkronizasyon bekliyor"}
            {queuedWrites > 0 && (
              <>
                {" "}
                · <CloudUpload className="size-3.5" />
                {queuedWrites} kayıt
              </>
            )}
          </div>
        </div>
        <nav
          className="mt-3 hidden items-center gap-1 overflow-x-auto border-t border-white/10 pt-2 lg:flex"
          aria-label={t("Ana gezinme")}
        >
          {NAV.filter((item) => item.to === "/yapay-zeka" || canUseModule(item.to)).map((item) => {
            const active = path.startsWith(item.to);
            const locked = !canUsePath(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                preload={false}
                onClick={() => haptic(8)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "glass-nav-item flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium",
                  active
                    ? "is-active text-primary"
                    : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
                )}
              >
                <item.icon className="size-4" />
                {t(item.label)}
                {locked && <span className="text-[9px] font-bold text-primary">K</span>}
              </Link>
            );
          })}
        </nav>
      </header>

      <main
        className={cn(
          "app-workspace w-full min-w-0 flex-1 px-4 pb-32 pt-4",
          toolbarPosition === "left" && "pl-14",
          toolbarPosition === "right" && "pr-14",
        )}
        onTouchStart={(e) => {
          startY.current = window.scrollY <= 0 ? (e.touches[0]?.clientY ?? null) : null;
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
          if (
            edgeStartX.current !== null &&
            touch &&
            touch.clientX - edgeStartX.current > Math.max(60, window.innerWidth * 0.22) &&
            path !== "/panel" &&
            window.history.length > 1
          ) {
            haptic(12);
            window.history.back();
          }
          edgeStartX.current = null;
          setPull(0);
          startY.current = null;
        }}
      >
        {showOpenJobs && openToday.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShowOpenJobs(false);
              router.history.push("/isler");
            }}
            className="mb-3 w-full rounded-xl border border-primary/30 bg-primary/10 p-3 text-left text-sm font-medium text-primary"
            role="status"
          >
            Bugün {openToday.length} açık işiniz var · görmek için dokunun
          </button>
        )}
        {(pull > 0 || refreshing) && (
          <div
            className="flex justify-center text-muted-foreground"
            style={{ height: refreshing ? 40 : pull }}
          >
            {refreshing ? (
              <Loader2 className="mt-2 size-5 animate-spin" />
            ) : (
              <ArrowDown
                className={cn("mt-2 size-5 transition", pull >= 60 && "rotate-180 text-primary")}
              />
            )}
          </div>
        )}
        {me.isLoading ? (
          <AppLoadingState
            variant={
              path === "/panel"
                ? "dashboard"
                : path.startsWith("/cari") || path === "/isler" || path === "/ekipman"
                  ? "list"
                  : "form"
            }
          />
        ) : !isUsta && !["/ayarlar", "/yevmiye"].includes(path) ? (
          <div className="rounded-2xl border bg-card p-6 text-center">
            <h2 className="text-lg font-semibold">{t("Bu bölüm çalışma alanı sahibine açık")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Ekip hesabınızın izin verdiği bölümleri kullanabilirsiniz.")}
            </p>
          </div>
        ) : !canUseModule(path) ? (
          <div className="mx-auto max-w-md rounded-2xl border border-amber-500/25 bg-card p-6 text-center">
            <LockKeyhole className="mx-auto size-8 text-primary" />
            <h2 className="mt-3 text-lg font-semibold">{t("Bu bölüme erişiminiz kısıtlı")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t(
                "Bu bölüm hesabınız için yönetici tarafından kapatılmış. Erişim gerekiyorsa lütfen yetkili ile iletişime geçin.",
              )}
            </p>
          </div>
        ) : (
          <div key={path} className="app-page-enter min-w-0">
            {without("RouteOutlet") || minimalShell ? (
              <p>Panel içeriği geçici olarak devre dışı.</p>
            ) : (
              <StableRouteOutlet />
            )}
          </div>
        )}
      </main>

      {showScrollTop && (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={t("Yukarı çık")}
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "auto"
                : "smooth",
            })
          }
          className="fixed bottom-[calc(10rem+env(safe-area-inset-bottom))] right-4 z-30 size-11 rounded-full border bg-background/90 shadow-lg backdrop-blur transition duration-200 hover:-translate-y-0.5"
        >
          <ArrowUp className="size-4" />
        </Button>
      )}

      {isUsta && mobileQuickAdd && path !== "/ayarlar" && (
        <div className="speed-dial fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-[max(1.25rem,calc(50%-18rem+1.25rem))] z-40 lg:bottom-5">
          {quickMenuOpen && (
            <>
              <button
                type="button"
                aria-label="Hızlı menüyü kapat"
                className="speed-dial-backdrop fixed inset-0 -z-10"
                onClick={() => setQuickMenuOpen(false)}
              />
              <div className="speed-dial-actions absolute bottom-[4.4rem] right-0 flex w-52 flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    haptic.light();
                    setQuickMenuOpen(false);
                    window.dispatchEvent(new Event("saha-request-job-form"));
                  }}
                  className="speed-dial-item"
                >
                  <HardHat className="size-4" />
                  Yeni iş başlat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptic.light();
                    setQuickMenuOpen(false);
                    setQuickAddKind("customer");
                    setAddOpen(true);
                  }}
                  className="speed-dial-item"
                >
                  <UserPlus className="size-4" />
                  Yeni müşteri
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptic.light();
                    setQuickMenuOpen(false);
                    setQuickAddKind("tx");
                    setAddOpen(true);
                  }}
                  className="speed-dial-item"
                >
                  <HandCoins className="size-4" />
                  Tahsilat ekle
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptic.light();
                    setQuickMenuOpen(false);
                    setQuickAddKind("expense");
                    setAddOpen(true);
                  }}
                  className="speed-dial-item"
                >
                  <Receipt className="size-4" />
                  Gider kaydet
                </button>
              </div>
            </>
          )}
          <Button
            aria-label={
              path.startsWith("/cari")
                ? "Yeni müşteri ekle"
                : quickMenuOpen
                  ? "Hızlı işlemleri kapat"
                  : "Hızlı işlemler"
            }
            aria-haspopup="dialog"
            aria-expanded={path.startsWith("/cari") ? addOpen : quickMenuOpen}
            onClick={() => {
              haptic.light();
              if (path.startsWith("/cari")) {
                setQuickAddKind("customer");
                setAddOpen(true);
                return;
              }
              setQuickMenuOpen((open) => !open);
            }}
            className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg transition-transform duration-300 active:scale-95"
          >
            <Plus
              className={`size-6 transition-transform duration-300 ${quickMenuOpen ? "rotate-45" : ""}`}
            />
          </Button>
        </div>
      )}

      <nav
        className={cn(
          "mobile-glass-dock safe-bottom fixed inset-x-3 bottom-[calc(.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl rounded-2xl border bg-background/90 p-1.5 shadow-2xl backdrop-blur-xl transition-transform duration-200 lg:hidden",
          keyboardOpen && "translate-y-full pointer-events-none",
        )}
        style={
          {
            "--dock-active-index": `${
              Math.max(
                0,
                mobileNav
                  .filter((target) => canUseModule(target))
                  .findIndex((target) => path.startsWith(target)),
              ) *
              (100 / 6)
            }%`,
          } as React.CSSProperties
        }
      >
        <span className="dock-active-indicator" aria-hidden="true" />
        <div className="mx-auto grid max-w-xl grid-cols-6">
          {mobileNav
            .filter((target) => canUseModule(target))
            .map((target) => {
              const n = MOBILE_NAV_OPTIONS.find((item) => item.to === target)!;
              const active = path.startsWith(n.to);
              const locked = !canUsePath(n.to);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  preload={false}
                  onClick={() => haptic(8)}
                  aria-current={active ? "page" : undefined}
                  onPointerDown={() => {
                    longPressTimer.current = window.setTimeout(() => {
                      setLongPressedPath(target);
                      haptic.light();
                      if (longPressHintTimer.current !== null)
                        window.clearTimeout(longPressHintTimer.current);
                      longPressHintTimer.current = window.setTimeout(
                        () => setLongPressedPath(null),
                        1100,
                      );
                    }, 350);
                  }}
                  onPointerUp={() => {
                    if (longPressTimer.current !== null)
                      window.clearTimeout(longPressTimer.current);
                  }}
                  onPointerCancel={() => {
                    if (longPressTimer.current !== null)
                      window.clearTimeout(longPressTimer.current);
                  }}
                  onPointerLeave={() => {
                    if (longPressTimer.current !== null)
                      window.clearTimeout(longPressTimer.current);
                  }}
                  className={cn(
                    "glass-nav-item relative flex min-w-0 flex-col items-center gap-1 py-3 text-[11px] font-medium",
                    active ? "is-active text-primary" : "text-muted-foreground",
                  )}
                >
                  {longPressedPath === target && (
                    <span className="pointer-events-none absolute -top-8 z-50 whitespace-nowrap rounded-lg border bg-popover px-2 py-1 text-[10px] font-semibold text-popover-foreground shadow-lg">
                      {t(n.label)}
                    </span>
                  )}
                  <span className="relative">
                    <n.icon className="size-5" />
                    {locked && (
                      <span className="absolute -right-2 -top-1 rounded-full bg-primary px-1 text-[7px] font-bold text-primary-foreground">
                        K
                      </span>
                    )}
                  </span>
                  {t(n.label)}
                  {n.to === "/isler" && openToday.length > 0 && (
                    <span
                      className="absolute right-1/4 top-1 min-w-4 rounded-full bg-primary px-1 text-center text-[9px] leading-4 text-primary-foreground"
                      aria-label={`${openToday.length} açık iş`}
                    >
                      {openToday.length}
                    </span>
                  )}
                </Link>
              );
            })}
          <ShellMenu
            label={t("Daha fazla bölüm")}
            triggerClassName="flex min-h-16 flex-col items-center justify-center gap-1 rounded-none px-2 text-[11px] font-medium text-muted-foreground"
            contentClassName="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 top-auto z-[70] mb-2 max-h-[min(70dvh,32rem)] w-72"
            items={[
              ...MOBILE_NAV_OPTIONS.filter(
                (item) =>
                  item.to === "/yapay-zeka" ||
                  (!mobileNav.includes(item.to) &&
                    (isUsta || me.isLoading) &&
                    canUseModule(item.to)),
              ),
              ...(isUsta ? featureMenu.filter((item) => canUseModule(item.to)) : []),
            ].map((item) => ({ ...item, label: t(item.label), locked: !canUsePath(item.to) }))}
          >
            <Menu className="size-5" />
            {t("Daha fazla")}
          </ShellMenu>
        </div>
      </nav>

      {isUsta && !minimalShell && !without("GlobalSearch") && (
        <GlobalSearch
          open={searchOpen}
          initialQuery={searchSeed}
          onOpenChange={handleSearchOpenChange}
          onPick={(id) => router.history.push(`/cari/${encodeURIComponent(id)}`)}
        />
      )}
      {isUsta && !minimalShell && !without("QuickAdd") && (
        <QuickAdd
          open={addOpen}
          initialKind={quickAddKind}
          onOpenChange={handleQuickAddOpenChange}
        />
      )}
      {me.data && !minimalShell && !without("DeviceLock") && <DeviceLock user={me.data.id} />}
    </div>
  );
}
