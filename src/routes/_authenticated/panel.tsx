import { financeAssistantInsights, assistantQuestions } from "@/lib/assistant-insights";
import { WidgetSetup } from "@/core/WidgetSetup";
import { getAppLocale } from "@/lib/locale";
import { createFileRoute, Link, useNavigate, type ErrorComponentProps } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState, useMemo, useRef } from "react";
import { AlertTriangle, Check, MapPin, MessageCircle, Wallet, HardHat, WalletCards, TrendingUp, TrendingDown, UserPlus, Camera, QrCode, RefreshCw, ArrowUpRight, Clock3, FileText, Info, CalendarDays, Eye, EyeOff, Users, Wrench, Coins, Landmark, HandCoins, Receipt, CalendarClock, Calculator, ShoppingCart, Cloud, Settings, Award, ClipboardList } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { canUseExpenseCategory, customerRestriction, EXPENSE_LABELS, formatTL, monthKey, overdueAmount, todayISO, type ExpenseCategory } from "@/lib/finance";
import { pageHead, useSaveRecord } from "@/lib/work";
import { MaintenanceAlerts } from "@/components/app/MaintenanceAlerts";
import { getPosition, coordsOf, distanceMeters } from "@/lib/geo";
import { useMe } from "@/hooks/use-me";
import { toast } from "sonner";
import { openWhatsApp } from "@/lib/templates";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getLiveCurrencyRates } from "@/lib/currency.functions";
import { useRecords } from "@/lib/work";
import { CodeScanner } from "@/components/app/CodeScanner";
import { calculatePeriodFinance, periodDateBounds, type FinancePeriod } from "@/lib/finance-period";
import { AnimatedNumber } from "@/components/app/AnimatedNumber";
import { FinancialSparkline } from "@/components/app/FinancialSparkline";
import { SwipeActionRow } from "@/components/app/SwipeActionRow";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { forecastRevenueNext30Days } from "@/lib/revenue-forecast";
import { useUpcomingInstallments } from "@/lib/reminders";
import { PanelQuickActions } from "@/components/app/PanelQuickActions";

let dailyNetAnimated = false;

const WeeklyChart = lazy(() => import("@/components/app/PanelCharts").then((module) => ({ default: module.WeeklyChart })));
const FinanceChart = lazy(() => import("@/components/app/PanelCharts").then((module) => ({ default: module.FinanceChart })));
const ExpenseChart = lazy(() => import("@/components/app/PanelCharts").then((module) => ({ default: module.ExpenseChart })));

export const Route = createFileRoute("/_authenticated/panel")({
  head: () => pageHead("Panel", "Aylık gelir, gider ve kâr özeti."),
  component: Panel,
  errorComponent: PanelErrorComponent,
});

function PanelErrorComponent({ error }: ErrorComponentProps) {
  return <main className="flex min-h-[60dvh] items-center justify-center px-4 py-10"><section role="alert" className="w-full max-w-md rounded-2xl border bg-card p-6 text-center "><div className="mx-auto grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive"><AlertTriangle className="size-6"/></div><h1 className="mt-4 text-xl font-bold">Panel açılamadı</h1><p className="mt-2 text-sm text-muted-foreground">Beklenmeyen bir hata oluştu. Paneli yenileyerek tekrar deneyebilirsiniz.</p>{error instanceof Error && error.message && <p className="mt-2 break-words text-xs text-muted-foreground">{error.message}</p>}<Button type="button" className="mt-5" onClick={() => window.location.reload()}><RefreshCw className="size-4"/>Paneli Yenile</Button></section></main>;
}

type CustomerRow = NonNullable<ReturnType<typeof useCustomers>["data"]>[number];

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
function shiftMonth(m: string, d: number) {
  const [y = 2026, mo = 1] = m.split("-").map(Number);
  const dt = new Date(y, mo - 1 + d, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}


function Panel() {
  const [month] = useState(monthKey(todayISO()));
  const [financePeriod, setFinancePeriod] = useState<FinancePeriod>("month");
  const [customFrom, setCustomFrom] = useState(() => `${todayISO().slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(todayISO());
  const txs = useTransactions();
  const exps = useExpenses();
  const customers = useCustomers();
  const jobs = useRecords("job");
  const payrollEntries = useRecords("payroll");
  const payrollPayments = useRecords("payment");
  const payrollAdvances = useRecords("advance");
  const settings = useRecords("settings");
  const customerRows = customers.data;
  const saveJob = useSaveRecord("job");
  const me = useMe();
  const appointments = useRecords("appointment", Boolean(me.data?.isUsta));
  const meData = me.data;
  const today = todayISO();
  const todayAppointments = (appointments.data ?? []).filter(row =>
    String(row.payload.date ?? "").slice(0, 10) === today && row.payload.status !== "İptal");
  const greetingHour = new Date().getHours();
  const greeting = greetingHour < 12 ? "Günaydın" : greetingHour < 18 ? "İyi günler" : "İyi akşamlar";
  const dailyTips = ["Küçük kayıtlar ay sonunda büyük fark yaratır.", "Bugünkü tahsilatları iş bitiminde kontrol et.", "Yeni işlerde malzeme ve işçilik tutarını ayrı kaydet.", "Ödeme tarihlerini müşterilerle önceden netleştir."];
  const dailyTip = dailyTips[(Number(today.slice(-2)) - 1) % dailyTips.length];
  const installments = useUpcomingInstallments(Boolean(me.data?.isUsta && true));
  const businessProfile = useBusinessProfile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const revenueForecast = useQuery({
    queryKey: ["revenue_forecast", businessProfile.activeProfileId, jobs.dataUpdatedAt],
    enabled: !jobs.isLoading && !businessProfile.loading,
    queryFn: () => forecastRevenueNext30Days(jobs.data ?? []),
    staleTime: 60 * 60_000,
    gcTime: 24 * 60 * 60_000,
    refetchInterval: 60 * 60_000,
  });
  const monthlyGoalProgress = useMemo(() => {
    const config = settings.data?.[0]?.payload ?? {};
    const revenueTarget = Number(config.target ?? 0);
    const jobTarget = Number(config.monthly_jobs_target ?? 0);
    const customerTarget = Number(config.monthly_customers_target ?? 0);
    const currentMonth = monthKey(todayISO());
    const completedJobs = (jobs.data ?? []).filter((row) => row.payload.status === "Tamamlandı" && String(row.payload.completed_at ?? row.payload.date ?? "").startsWith(currentMonth)).length;
    const newCustomers = (customers.data ?? []).filter((row) => String(row.created_at ?? "").startsWith(currentMonth)).length;
    return [
      ...(revenueTarget > 0 ? [{ label: "Tahsilat", current: (txs.data ?? []).filter((row) => row.kind === "payment" && monthKey(row.occurred_on) === currentMonth).reduce((sum, row) => sum + Number(row.amount), 0), target: revenueTarget, money: true }] : []),
      ...(jobTarget > 0 ? [{ label: "Tamamlanan iş", current: completedJobs, target: jobTarget, money: false }] : []),
      ...(customerTarget > 0 ? [{ label: "Yeni müşteri", current: newCustomers, target: customerTarget, money: false }] : []),
    ];
  }, [settings.data, jobs.data, customers.data, txs.data]);
  const [nearby, setNearby] = useState<{ customer: CustomerRow; meters: number } | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [newActivityKey, setNewActivityKey] = useState<string | null>(null);
  const lastActivityKey = useRef<string | null>(null);
  const [kpiLive, setKpiLive] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const [syncedNow, setSyncedNow] = useState(false);
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  useEffect(() => {
    try { setFocusMode(localStorage.getItem("saha.panel.focus.v1") === "1"); }
    catch { /* Focus mode is an optional local preference. */ }
  }, []);
  function toggleFocusMode() {
    setFocusMode((current) => {
      const next = !current;
      try { localStorage.setItem("saha.panel.focus.v1", next ? "1" : "0"); }
      catch { /* Keep the preference for this session if storage is unavailable. */ }
      return next;
    });
  }
  const lastRateSnapshotAttempt = useRef<string | null>(null);
  const cachedRates = readCachedRates();
  const rates = useQuery({ queryKey: ["live-currency-rates"], queryFn: () => getLiveCurrencyRates(), ...(cachedRates ? { initialData: cachedRates.value, initialDataUpdatedAt: cachedRates.savedAt } : {}), staleTime: 5 * 60_000, gcTime: 24 * 60 * 60_000, refetchInterval: (query) => Math.max(60, query.state.data?.updateIntervalSeconds ?? 86_400) * 1000, refetchOnWindowFocus: true, retry: 1 });
  const rateHistory = useQuery({
    queryKey: ["exchange-rate-history", me.data?.id], enabled: Boolean(me.data?.id && true), staleTime: 30_000,
    queryFn: async () => {
      if (!me.data?.id) return null;
      const { data, error } = await supabase.from("work_records").select("id,created_at,payload").eq("kind", "exchange_rate").eq("owner_id", me.data.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data as { id: string; created_at: string; payload: Record<string, unknown> } | null;
    },
  });
  const saveRateSnapshot = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      if (!online) throw new Error("Çevrimdışısınız; canlı kur geçmişi bağlantı gelince yeniden denenir.");
      const { data: auth } = await supabase.auth.getSession();
      const profile = businessProfile.activeProfile;
      if (!auth.session || auth.session.user.id !== me.data?.id) throw new Error("Kur geçmişi için oturumu yenileyin.");
      if (!profile || profile.is_archived) throw new Error("Etkin usta profili yüklenemedi.");
      const { error } = await supabase.rpc("save_exchange_rate_snapshot", {
        _profile_id: profile.id,
        _usd: Number(payload.usd),
        _eur: Number(payload.eur),
        _gbp: Number(payload.gbp),
        _provider_updated_at: String(payload.provider_updated_at),
      });
      if (error) throw error;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["exchange-rate-history", me.data?.id] }); },
    onError: (error) => {
      console.error("Kur geçmişi kaydedilemedi:", error);
      const detail = error instanceof Error ? error.message : "Kur geçmişi yazma isteği tamamlanamadı.";
      toast.error("Kur geçmişi kaydedilemedi", { description: detail });
    },
  });
  useEffect(() => {
    // Current rates are public and remain available on the free plan. Persisting
    // rate history is separately gated, so do not send a write that the RLS layer
    // is expected to reject for users without the exchange-history feature.
    if (!rates.data || !meData?.id || !meData.isUsta || !true || businessProfile.loading || !businessProfile.activeProfileId || !online || saveRateSnapshot.isPending) return;
    const previous = rateHistory.data;
    const previousAt = Date.parse(String(previous?.payload.snapshot_at ?? previous?.created_at ?? ""));
    const providerStamp = rates.data.lastUpdatedAt;
    if (previous?.payload.provider_updated_at === providerStamp && Date.now() - previousAt < 9 * 60_000) return;
    if (lastRateSnapshotAttempt.current === providerStamp) return;
    const tryPerUsd = Number(rates.data.rates.TRY);
    if (!Number.isFinite(tryPerUsd) || tryPerUsd <= 0) return;
    const payload = {
      base: "TRY", source: "mid-market", provider_updated_at: providerStamp,
      usd: 1 / tryPerUsd,
      eur: Number(rates.data.rates.EUR) / tryPerUsd,
      gbp: Number(rates.data.rates.GBP) / tryPerUsd,
    };
    if ([payload.usd, payload.eur, payload.gbp].every((value) => Number.isFinite(value) && value > 0)) {
      lastRateSnapshotAttempt.current = providerStamp;
      saveRateSnapshot.mutate(payload);
    }
  }, [rates.data, meData, businessProfile.loading, businessProfile.activeProfileId, online, rateHistory.data, saveRateSnapshot]);
  useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  useEffect(() => { if (rates.data) { try { localStorage.setItem("saha.market-rates.v1", JSON.stringify({ value: rates.data, savedAt: Date.now() })); } catch { /* optional public market-rate cache */ } } }, [rates.data]);
  useEffect(() => {
    const ownerId = me.data?.id;
    if (!ownerId) { setKpiLive(false); return; }
    let active = true;
    let syncedTimer: number | null = null;
    const refreshKpis = () => {
      setSyncingNow(true); setSyncedNow(false);
      void Promise.all([queryClient.invalidateQueries({ queryKey: ["work"] }), queryClient.invalidateQueries({ queryKey: ["transactions"] }), queryClient.invalidateQueries({ queryKey: ["expenses"] })]).catch(() => undefined).finally(() => {
        if (!active) return;
        setSyncingNow(false); setSyncedNow(true);
        if (syncedTimer !== null) window.clearTimeout(syncedTimer);
        syncedTimer = window.setTimeout(() => { if (active) setSyncedNow(false); }, 1500);
      });
    };
    const channel = supabase.channel(`kpi_live:${ownerId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "work_records", filter: `owner_id=eq.${ownerId}` }, refreshKpis)
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions" }, refreshKpis)
      .on("postgres_changes", { event: "*", schema: "public", table: "expenses" }, refreshKpis)
      .subscribe((status) => { if (active) setKpiLive(status === "SUBSCRIBED"); });
    return () => { active = false; if (syncedTimer !== null) window.clearTimeout(syncedTimer); setKpiLive(false); setSyncingNow(false); setSyncedNow(false); void supabase.removeChannel(channel); };
  }, [me.data?.id, queryClient]);

  const data = useMemo(() => {
    const t = txs.data ?? [];
    const e = exps.data ?? [];
    const expenseCategories = Object.keys(EXPENSE_LABELS) as ExpenseCategory[];
    const canUseCategory = (category: ExpenseCategory) => canUseExpenseCategory(category, () => true);
    const byCat = [
      ...expenseCategories.filter(canUseCategory).map((c) => ({ name: EXPENSE_LABELS[c], value: e.filter((x) => x.category === c && monthKey(x.occurred_on) === month).reduce((a, x) => a + x.amount, 0) })),
      { name: "Diğer giderler", value: e.filter((x) => !canUseCategory(x.category) && monthKey(x.occurred_on) === month).reduce((sum, row) => sum + row.amount, 0) },
    ].filter((x) => x.value > 0);
    const bars = [-5, -4, -3, -2, -1, 0].map((d) => {
      const m = shiftMonth(month, d);
      const lastDay = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate();
      const finance = calculatePeriodFinance({ transactions: t, expenses: e, payroll: payrollEntries.data ?? [], advances: payrollAdvances.data ?? [], payrollPayments: payrollPayments.data ?? [], from: `${m}-01`, to: `${m}-${String(lastDay).padStart(2, "0")}` });
      return { name: new Date(m + "-01T00:00:00").toLocaleDateString(getAppLocale(), { month: "short" }), Alacak: finance.grossAccrued, Tahsilat: finance.collected, Gider: finance.expenses, Yevmiye: finance.payrollEarned, Avans: finance.advancesPaid, "Yevmiye ödemesi": finance.payrollPaid, "Net nakit": finance.netCashFlow };
    });
    // Group once: filtering the entire transaction history for every customer
    // made dashboard updates O(customers × transactions), freezing the UI on
    // accounts with a long history (including while a quick form was opening).
    const transactionsByCustomer = new Map<string, typeof t>();
    for (const transaction of t) {
      const bucket = transactionsByCustomer.get(transaction.customer_id) ?? [];
      bucket.push(transaction);
      transactionsByCustomer.set(transaction.customer_id, bucket);
    }
    const overdue = (customers.data ?? [])
      .map((c) => {
        const customerTransactions = transactionsByCustomer.get(c.id) ?? [];
        return { c, overdue: overdueAmount(customerTransactions, new Date(), c.payment_due_days ?? 15) };
      })
      .filter((x) => x.overdue > 0)
      .sort((a, b) => b.overdue - a.overdue);
    const jobRows = jobs.data ?? [];
    const todayDate = new Date();
    const start = new Date(todayDate); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 6);
    const localKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const weekJobs = jobRows.filter((j) => { const doneOn = String(j.payload.completed_at ?? j.payload.date ?? "").slice(0, 10); return j.payload.status === "Tamamlandı" && doneOn >= localKey(start) && doneOn <= todayISO(); });
    const weekly = Array.from({ length: 7 }, (_, index) => {
      const d = new Date(start); d.setDate(start.getDate() + index);
      const key = localKey(d);
      return { key, name: d.toLocaleDateString(getAppLocale(), { weekday: "short" }).replace(".", ""), count: weekJobs.filter((j) => String(j.payload.completed_at ?? j.payload.date ?? "").slice(0, 10) === key).length, today: key === todayISO() };
    });
    const todayJobs = jobRows
      .filter((row) => String(row.payload.date ?? "").slice(0, 10) === todayISO() && row.payload.status !== "İptal")
      .sort((a, b) => String(a.payload.start_time ?? "").localeCompare(String(b.payload.start_time ?? "")))
      .slice(0, 6)
      .map((row) => ({
        id: row.id,
        title: String(row.payload.title ?? "İş kaydı"),
        customer: customers.data?.find((customer) => customer.id === row.payload.customer_id)?.name ?? "Müşteri seçilmemiş",
        status: String(row.payload.status ?? "Planlandı"),
        time: String(row.payload.start_time ?? "").slice(0, 5),
      }));
    const todayJobCount = jobRows.filter((row) => String(row.payload.date ?? "").slice(0, 10) === todayISO() && row.payload.status !== "İptal").length;
    const activity = [
      ...jobRows.map((row) => ({ id: row.id, kind: "job", date: row.created_at, title: String(row.payload.title ?? "İş kaydı"), amount: Number(row.payload.price ?? 0) })),
      ...t.map((row) => ({ id: row.id, kind: row.kind === "payment" ? "payment" : "debt", date: row.occurred_on, title: row.description || (row.kind === "payment" ? "Tahsilat" : "İş / alacak"), amount: Number(row.amount) })),
      ...e.map((row) => ({ id: row.id, kind: "expense", date: row.occurred_on, title: row.description || "Gider", amount: Number(row.amount) })),
    ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    return { byCat, bars, overdue, todayJobs, todayJobCount, weekly, weekCount: weekJobs.length, activity };
  }, [txs.data, exps.data, payrollEntries.data, payrollPayments.data, payrollAdvances.data, customers.data, month, jobs.data, meData]);

  const newestActivityKey = data.activity[0] ? `${data.activity[0].kind}-${data.activity[0].id}` : null;
  useEffect(() => {
    if (!newestActivityKey) return;
    if (lastActivityKey.current === null) { lastActivityKey.current = newestActivityKey; return; }
    if (lastActivityKey.current === newestActivityKey) return;
    lastActivityKey.current = newestActivityKey;
    setNewActivityKey(newestActivityKey);
    const timer = window.setTimeout(() => setNewActivityKey((current) => current === newestActivityKey ? null : current), 1200);
    return () => window.clearTimeout(timer);
  }, [newestActivityKey]);

  const briefing = useMemo(() => {
    const through = new Date(`${today}T00:00:00`);
    through.setDate(through.getDate() + 3);
    const throughDate = `${through.getFullYear()}-${String(through.getMonth() + 1).padStart(2, "0")}-${String(through.getDate()).padStart(2, "0")}`;
    const dueInstallments = (installments.data ?? []).filter((row) => row.due_on <= throughDate && Number(row.amount) > Number(row.paid_amount)).length;
    const openJobs = (jobs.data ?? []).filter((row) => row.payload.status !== "Tamamlandı" && row.payload.status !== "İptal").length;
    return {
      overdueCustomers: data.overdue.length,
      overdueAmount: data.overdue.reduce((sum, row) => sum + row.overdue, 0),
      dueInstallments,
      openJobs,
    };
  }, [data.overdue, installments.data, jobs.data, today]);

  const financeBounds = periodDateBounds(financePeriod, customFrom, customTo);
  const financeQueries = [txs, exps, payrollEntries, payrollPayments, payrollAdvances] as const;
  const financeLoadError = financeQueries.some((query) => query.isError);
  const periodFinance = useMemo(() => calculatePeriodFinance({
    transactions: txs.data ?? [], expenses: exps.data ?? [],
    payroll: payrollEntries.data ?? [],
    advances: payrollAdvances.data ?? [], payrollPayments: payrollPayments.data ?? [],
    from: financeBounds.from, to: financeBounds.to,
  }), [txs.data, exps.data, payrollEntries.data, payrollPayments.data, payrollAdvances.data, financeBounds.from, financeBounds.to]);
  const todayFinance = calculatePeriodFinance({
    transactions: txs.data ?? [], expenses: exps.data ?? [],
    payroll: payrollEntries.data ?? [], advances: payrollAdvances.data ?? [],
    payrollPayments: payrollPayments.data ?? [], from: today, to: today,
  });
  const assistantInsights = useMemo(() => financeAssistantInsights({
    day: today, transactions: txs.data ?? [], expenses: exps.data ?? [],
    customers: customers.data ?? [], jobs: jobs.data ?? [],
  }), [today, txs.data, exps.data, customers.data, jobs.data]);

  const dailyLoading = txs.isLoading || exps.isLoading || payrollEntries.isLoading || payrollPayments.isLoading || payrollAdvances.isLoading;
  const [dailyProgress, setDailyProgress] = useState<number | null>(() =>
    !dailyNetAnimated && typeof window !== "undefined" && document.documentElement.dataset.motion === "full"
      && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : null,
  );
  useEffect(() => {
    if (dailyLoading) return;
    if (dailyNetAnimated || document.documentElement.dataset.motion !== "full"
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDailyProgress(null);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      if (document.documentElement.dataset.motion !== "full" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        dailyNetAnimated = true;
        setDailyProgress(null);
        return;
      }
      const progress = Math.min(1, (now - start) / 500);
      setDailyProgress(progress < 1 ? progress : null);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else dailyNetAnimated = true;
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); dailyNetAnimated = true; };
  }, [dailyLoading]);


  useEffect(() => {
    let active = true;
    if (!customerRows?.length) return;
    void getPosition(5000).then((position) => {
      if (!active) return;
      const closest = customerRows.map((customer) => { const coords = coordsOf({ lat: customer.latitude, lng: customer.longitude }); return coords ? { customer, meters: distanceMeters(position, coords) } : null; }).filter((row): row is { customer: CustomerRow; meters: number } => row !== null && row.meters <= 100).sort((a, b) => a.meters - b.meters)[0] ?? null;
      setNearby(closest);
    }).catch(() => setNearby(null));
    return () => { active = false; };
  }, [customerRows]);

  function startNearbyJob(customer: CustomerRow) {
    const related = (txs.data ?? []).filter((tx) => tx.customer_id === customer.id);
    const risk = customerRestriction(customer, related);
    if (risk?.blocked) { toast.error("Cari kilidi aktif; önce tahsilat alın."); void navigate({ to: "/cari/$id", params: { id: customer.id } }); return; }
    saveJob.mutate({ owner_id: me.data?.id, payload: { title: "Hızlı saha işi", customer_id: customer.id, address: customer.address ?? "", date: today, status: "Devam Ediyor", seconds: 0, started_at: new Date().toISOString(), no_machine: true, equipment_id: null, vat_rate: 0 } }, { onSuccess: () => void navigate({ to: "/isler" }) });
  }

  function openJobs(mode: "job" | "camera") {
    if (mode === "job") { void navigate({ to: "/isler", search: { action: "new" } } as never); return; }
    try { sessionStorage.setItem("saha.openJobForm", mode); } catch { /* navigation still works if storage is disabled */ }
    void navigate({ to: "/isler" });
  }
  function openCustomers() {
    void navigate({ to: "/cari/yeni" });
  }

  return (
    <div className={`dashboard-enter dashboard-studio mx-auto max-w-7xl space-y-4 pb-6 sm:space-y-6 sm:pb-8 ${focusMode ? "dashboard-focus" : ""}`}>
      <section className="space-y-4" aria-label="Bugünün işleri">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm text-muted-foreground">{new Date(today + "T12:00:00").toLocaleDateString(getAppLocale(), { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 className="text-2xl font-semibold">Bugün</h1></div>
          {me.data?.isUsta && <button type="button" className="app-button rounded-xl bg-primary px-4 text-primary-foreground"
            onClick={() => window.dispatchEvent(new Event("saha-open-quick-add"))}>+ Ekle</button>}
        </header>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { title: "Bugünkü işler", to: "/isler", count: data.todayJobCount, loading: jobs.isLoading, names: data.todayJobs.map(row => row.title) },
            { title: "Tahsil edilecekler", to: "/cari", count: data.overdue.length, loading: customers.isLoading || txs.isLoading, names: data.overdue.slice(0, 3).map(row => row.c.name) },
            { title: "Randevular", to: "/randevu", count: todayAppointments.length, loading: appointments.isLoading, names: todayAppointments.slice(0, 3).map(row => String(row.payload.title || row.payload.customer_name || "Randevu")) },
          ].map(card => <Link key={card.to} to={card.to} preload="intent" className="block rounded-2xl border bg-card p-4 hover:bg-accent">
            <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{card.title}</h2><ArrowUpRight className="size-4 text-primary"/></div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{card.loading ? "…" : card.count}</p>
            <p className="mt-2 text-sm text-muted-foreground">{card.loading ? "Yükleniyor…" : card.names.length ? card.names.slice(0, 3).join(" · ") : "Henüz kayıt yok. Ayrıntıları açıp yeni kayıt ekleyin."}</p>
          </Link>)}
        </div>
      </section>
      <details className="space-y-4">
        <summary className="cursor-pointer rounded-xl border bg-card px-4 py-3 font-semibold">Diğer panel ayrıntıları</summary>
      <header className="overview-intro">
        <div className="overview-intro-content">
          <p className="overview-date"><CalendarDays size={15} aria-hidden="true"/> {new Date(`${today}T12:00:00`).toLocaleDateString(getAppLocale(), { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1>{greeting}, çalışma alanınız</h1>
          <p className="overview-description">Saha işlerinizi ve finansal durumunuzu tek ekrandan takip edin.</p>
          <nav className="overview-actions" aria-label="Hızlı erişim">
            <Link to="/atolye" search={{modul:0}}><Wrench size={16} aria-hidden="true"/> Saha atölyesi <ArrowUpRight size={15} aria-hidden="true"/></Link>
            <Link to="/yapay-zeka"><MessageCircle size={16} aria-hidden="true"/> Asistan</Link>
          </nav>
        </div>
        <svg className="overview-art" viewBox="0 0 420 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="overview-line" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#48c7b1" stopOpacity=".12"/><stop offset="1" stopColor="#a3f4dc" stopOpacity=".9"/></linearGradient>
            <linearGradient id="overview-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#53cfb3" stopOpacity=".23"/><stop offset="1" stopColor="#53cfb3" stopOpacity="0"/></linearGradient>
          </defs>
          <g stroke="#8fe8d1" strokeOpacity=".12" strokeWidth="1">
            {[40, 85, 130, 175, 220].map(y => <path key={y} d={`M0 ${y}H420`}/>)}
            {[40, 90, 140, 190, 240, 290, 340, 390].map(x => <path key={x} d={`M${x} 0V220`}/>)}
          </g>
          <path d="M0 177 C30 176 38 145 67 151 S105 164 133 130 S175 139 201 105 S237 119 265 79 S302 92 330 57 S373 65 420 23 V220 H0Z" fill="url(#overview-fill)"/>
          <path className="overview-trace" d="M0 177 C30 176 38 145 67 151 S105 164 133 130 S175 139 201 105 S237 119 265 79 S302 92 330 57 S373 65 420 23" fill="none" stroke="url(#overview-line)" strokeWidth="2.5" strokeLinecap="round" pathLength="1"/>
          <circle cx="330" cy="57" r="5" fill="#a3f4dc"/><circle cx="330" cy="57" r="10" fill="none" stroke="#a3f4dc" strokeOpacity=".35"/>
        </svg>
      </header>
      {!focusMode && <PanelQuickActions customers={customerRows ?? []} loading={customers.isLoading}/>}
      <section className="rounded-2xl border bg-card p-4 sm:p-6" aria-label="Bugün">
        <p className="text-xs font-medium text-muted-foreground">Bugün · {new Date(today + "T12:00:00").toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}</p>
        <h2 className="panel-daily-net mt-2 text-3xl font-bold leading-none tabular-nums" aria-label="Bugünkü net tutar">
          {dailyLoading ? <span className="shimmer-skeleton inline-block h-10 w-32 rounded" aria-label="Yükleniyor"/>
            : dailyProgress === null ? formatTL(todayFinance.netCashFlow)
            : <span aria-hidden="true"><AnimatedNumber value={formatTL(todayFinance.netCashFlow * dailyProgress)}/></span>}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-3 text-sm">
          <p className="text-muted-foreground">Gelir <strong className="ml-1 font-bold tabular-nums text-success">{formatTL(todayFinance.collected)}</strong></p>
          <p className="text-muted-foreground">Gider <strong className="ml-1 font-bold tabular-nums text-destructive">{formatTL(todayFinance.expenses + todayFinance.payrollPaid + todayFinance.advancesPaid)}</strong></p>
        </div>
      </section>
      {!focusMode && ![txs, exps, customers, jobs].some((query) => query.isLoading || query.isError) && (
        <section className="rounded-2xl border bg-card p-4" aria-label="Bugünün özeti">
          <h2 className="font-semibold">Bugünün özeti</h2>
          <ul className="mt-2 divide-y">
            {assistantQuestions.slice(0, 3).map(({ id }) => <li key={id}>
              <Link to="/yapay-zeka" search={{ soru: id }} className="block min-h-11 py-3 text-sm hover:text-primary">{assistantInsights[id].text}</Link>
            </li>)}
          </ul>
        </section>
      )}
      <WidgetSetup count={data.todayJobCount} net={formatTL(periodFinance.netCashFlow)}/>
      {!focusMode && <section aria-label="Günlük özet" className="grid gap-2 rounded-2xl border bg-card p-3 sm:grid-cols-3">
        <p className={`col-span-full rounded-xl border px-3 py-2 text-sm font-semibold transition-colors duration-[280ms] motion-reduce:transition-none ${greetingHour < 12 ? "border-amber-400/25 bg-card text-amber-800 dark:text-amber-200" : greetingHour < 18 ? "border-sky-400/25 bg-card text-sky-800 dark:text-sky-200" : "border-indigo-400/25 bg-card text-indigo-200"}`}>{greeting} · Günün finans ve iş özeti</p>
        <p className="col-span-full -mt-1 text-xs text-muted-foreground">{(dailyTip ?? "").split(" ").map((word, index) => <span key={`${today}-${index}`} className="daily-tip-word inline-block" style={{ animationDelay: `${index * 34}ms` }}>{word}&nbsp;</span>)}</p>
        <Link to="/cari" className="rounded-xl p-3 transition-colors hover:bg-secondary/60"><p className="text-xs text-muted-foreground">Vadesi geçmiş cari</p><p className="num mt-1 text-lg font-semibold">{customers.isLoading ? "—" : formatTL(briefing.overdueAmount)}</p><p className="mt-0.5 text-xs text-muted-foreground">{briefing.overdueCustomers} müşteri · ayrıntıya git</p></Link>
        <Link to="/borc" className="rounded-xl p-3 transition-colors hover:bg-secondary/60"><p className="text-xs text-muted-foreground">Yaklaşan / geciken taksit</p><p className="num mt-1 text-lg font-semibold">{installments.isLoading ? "—" : briefing.dueInstallments}</p><p className="mt-0.5 text-xs text-muted-foreground">Önümüzdeki 3 gün ve vadesi geçmiş · taksitlere git</p></Link>
        <Link to="/isler" className="rounded-xl p-3 transition-colors hover:bg-secondary/60"><p className="text-xs text-muted-foreground">Bekleyen işler</p><p className="num mt-1 text-lg font-semibold">{jobs.isLoading ? "—" : briefing.openJobs}</p><p className="mt-0.5 text-xs text-muted-foreground">Tamamlanmamış saha kaydı · işlere git</p></Link>
      </section>}
      <section aria-labelledby="panel-finance-summary" className="dashboard-finance-hero relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-card via-card to-primary/[0.08] p-3.5 sm:p-6">
        <span aria-hidden="true" className="dashboard-ambient-glow pointer-events-none absolute -right-12 -top-16 -z-0 size-64 rounded-full" />

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Finans özeti {kpiLive && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 tracking-normal text-emerald-700 dark:text-emerald-300"><span className="size-1.5 rounded-full bg-emerald-500"/>Canlı</span>}{syncingNow ? <Cloud aria-label="Kayıtlar eşitleniyor" className="size-3.5 animate-bounce text-primary"/> : syncedNow && <Check aria-label="Kayıtlar eşitlendi" className="size-3.5 text-emerald-500"/>}</p><h1 id="panel-finance-summary" className="mt-1 text-xl font-bold sm:text-2xl">Döneminin finans görünümü</h1><p className="mt-1 text-xs text-muted-foreground">{financeBounds.from === financeBounds.to ? financeBounds.from : `${financeBounds.from} – ${financeBounds.to}`} · kayıtlı operasyon verileri</p></div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" className="min-h-11 rounded-xl" aria-pressed={focusMode} onClick={toggleFocusMode}>
              {focusMode ? <Eye className="size-4"/> : <EyeOff className="size-4"/>}
              <span className="hidden sm:inline">{focusMode ? "Tüm panel" : "Odak modu"}</span>
              <span className="sm:hidden">{focusMode ? "Tümü" : "Odak"}</span>
            </Button>
            <Link to="/rapor" className="inline-flex min-h-11 items-center gap-2 rounded-xl border bg-background/80 px-3 text-sm font-semibold text-primary hover:bg-primary/5"><FileText className="size-4"/><span className="hidden sm:inline">Aylık rapor</span><span className="sm:hidden">Rapor</span></Link>
          </div>
        </div>
        <div role="group" aria-label="Finans özeti dönemi" className="scrollbar-soft -mx-3.5 mt-4 flex flex-nowrap gap-2 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {([ ["today", "Bugün"], ["week", "Bu hafta"], ["month", "Bu ay"], ["year", "Bu yıl"], ["custom", "Özel"] ] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={financePeriod === value} onClick={() => setFinancePeriod(value)} className={`min-h-10 shrink-0 rounded-xl border px-3.5 text-[13px] font-semibold transition duration-200 active:scale-[.97] ${financePeriod === value ? "border-primary bg-primary text-primary-foreground shadow-md " : "bg-background/70 text-muted-foreground hover:text-foreground"}`}>{label}</button>)}
          {financePeriod === "custom" && <div className="flex flex-wrap items-center gap-2"><label className="sr-only" htmlFor="finance-period-from">Başlangıç tarihi</label><input id="finance-period-from" type="date" value={customFrom} max={customTo || undefined} onChange={(event) => setCustomFrom(event.target.value)} className="min-h-10 rounded-xl border bg-background px-2 text-sm"/><span aria-hidden="true" className="text-muted-foreground">–</span><label className="sr-only" htmlFor="finance-period-to">Bitiş tarihi</label><input id="finance-period-to" type="date" value={customTo} min={customFrom || undefined} max={todayISO()} onChange={(event) => setCustomTo(event.target.value)} className="min-h-10 rounded-xl border bg-background px-2 text-sm"/></div>}
        </div>
        {financeBounds.from > financeBounds.to ? <p role="alert" className="mt-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">Başlangıç tarihi bitiş tarihinden sonra olamaz.</p> : financeQueries.some((query) => query.isLoading) ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Finans özeti yükleniyor" aria-busy="true">{[0,1,2,3].map((index) => <Skeleton key={index} className="h-24 rounded-2xl"/>)}<Skeleton className="h-36 rounded-2xl sm:col-span-2 lg:col-span-4"/></div> : financeLoadError ? <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/[.06] p-4"><div><p className="font-semibold">Finans verileri yüklenemedi</p><p className="mt-1 text-sm text-muted-foreground">Bağlantı veya oturum yanıt vermedi. Yeniden deneyebilirsiniz; kayıtlarınız değiştirilmedi.</p></div><Button type="button" variant="outline" onClick={() => void Promise.all(financeQueries.map((query) => query.refetch()))}><RefreshCw className="size-4"/>Yeniden dene</Button></div> : !periodFinance.hasData ? <div className="dashboard-empty-state mt-4"><span className="dashboard-empty-icon"><WalletCards className="size-5"/></span><div><p className="font-semibold">Bu dönemde kayıtlı finans hareketi yok</p><p className="mt-1 text-sm text-muted-foreground">Özet yalnızca kaydedilmiş tahsilat, gider ve yevmiye kayıtlarını gösterir; banka bakiyesi tahmin etmez.</p></div></div> : <>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:gap-3 lg:grid-cols-4">
            <SummaryCard label="Brüt iş / alacak" value={periodFinance.grossAccrued} helper="Dönem içinde kaydedilmiş borç işlemlerinin KDV dâhil toplamı; tahsil edildiği anlamına gelmez." tone="text-sky-700 dark:text-sky-300"/>
            <SummaryCard label="Tahsil edilen" value={periodFinance.collected} helper="Dönem içinde kaydedilmiş cari tahsilatları. Kasa hareketleri bu toplama dahil değildir." tone="text-emerald-700 dark:text-emerald-300"/>
            <SummaryCard label="Gider" value={periodFinance.expenses} helper="Giderler sayfasındaki dönem kayıtları." tone="text-rose-700 dark:text-rose-300"/>
            <SummaryCard label="Hak edilen yevmiye" value={periodFinance.payrollEarned} helper={`Dönem yevmiye kayıtları. Avans: ${formatTL(periodFinance.advancesPaid)} · Ödenen: ${formatTL(periodFinance.payrollPaid)}. Yabancı para kayıtları bu TRY toplamına katılmaz.`} tone="text-amber-700 dark:text-amber-300"/>
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="dashboard-cash-card rounded-2xl bg-slate-950 p-4 text-white sm:p-5"><div className="flex items-start justify-between gap-2"><div><p className="flex items-center gap-2 text-xs font-medium text-slate-300"><WalletCards className="size-4 text-emerald-300"/>Net nakit akışı</p><p className={`num mt-2 break-words text-3xl font-bold sm:text-4xl ${periodFinance.netCashFlow < 0 ? "text-rose-300" : "text-emerald-300"}`}>{periodFinance.netCashFlow < 0 ? "−" : ""}{formatTL(Math.abs(periodFinance.netCashFlow))}</p><p className="mt-1 text-[11px] text-slate-400">Tahsilat − gider − ödenen yevmiye − avans</p></div><details className="relative"><summary aria-label="Net nakit akışı hesaplama bilgisi" className="flex size-9 cursor-pointer list-none items-center justify-center rounded-full bg-white/10 text-slate-200"><Info className="size-4"/></summary><p className="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-white/15 bg-slate-900 p-3 text-xs leading-relaxed text-slate-200 ">Bu, uygulamada kaydedilmiş dönem tahsilatlarından gider, yevmiye ödemesi ve avansların çıkarılmasıyla bulunan nakit akışı göstergesidir. Banka bakiyesi veya tam muhasebe kârı değildir; Kasa & Para Akışı hareketleri cihazda ayrıca tutulur.</p></details></div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">{([ ["USD", "$", Number(rates.data?.rates.TRY) > 0 ? periodFinance.netCashFlow / Number(rates.data?.rates.TRY) : NaN], ["EUR", "€", Number(rates.data?.rates.TRY) > 0 ? periodFinance.netCashFlow * Number(rates.data?.rates.EUR) / Number(rates.data?.rates.TRY) : NaN], ["GBP", "£", Number(rates.data?.rates.TRY) > 0 ? periodFinance.netCashFlow * Number(rates.data?.rates.GBP) / Number(rates.data?.rates.TRY) : NaN] ] as const).map(([code, symbol, amount]) => <div key={code} className="min-w-0 rounded-xl bg-white/[0.06] p-2.5"><p className="text-[10px] font-semibold text-slate-400">{code} · yaklaşık piyasa değeri</p><p className="num mt-1 truncate text-sm font-bold text-white">{Number.isFinite(amount) ? `${symbol}${new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)}` : "Kur yok"}</p><p className="num mt-1 truncate text-[9px] text-slate-400">1 {code} = {Number(rates.data?.rates.TRY) > 0 && Number(rates.data?.rates[code]) > 0 ? formatTL(Number(rates.data?.rates.TRY) / Number(rates.data?.rates[code])) : "—"}</p></div>)}</div>
              <p className="mt-2 text-[10px] leading-4 text-slate-400">TRY ana tutar: {formatTL(periodFinance.netCashFlow)} · Kur: {rates.data?.provider ?? "—"} ({"günlük referans"}) · sağlayıcı zamanı: {rates.data?.lastUpdatedAt ? relativeTime(rates.data.lastUpdatedAt) : "—"} · son kontrol: {rates.data?.fetchedAt ? relativeTime(rates.data.fetchedAt) : "—"} · yenileme: {intervalText(rates.data?.updateIntervalSeconds ?? 86_400)}{rates.data?.isStale || rates.data?.warning || !online || rates.isError ? " · son bilinen / güncel değil" : ""}. Banka alış/satış fiyatı değildir.</p>
              {rates.isError && !rates.data && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-rose-200"><span>Kur alınamadı; döviz karşılıkları gösterilemiyor.</span><Button type="button" variant="secondary" size="sm" disabled={rates.isFetching} onClick={() => void rates.refetch()}><RefreshCw className={`size-3.5 ${rates.isFetching ? "animate-spin" : ""}`}/>Tekrar dene</Button></div>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <SummaryCard label="Dönem içi borç farkı" value={periodFinance.outstandingReceivable} helper="Dönemde kaydedilen borçlar eksi dönem tahsilatlarıdır; önceki dönem bakiyesi ve ödeme dağılımını içermez." tone="text-amber-700 dark:text-amber-300"/>
              <div className="rounded-2xl border bg-background/70 p-3 sm:p-4"><p className="text-xs text-muted-foreground">Kayıt kapsamı</p><p className="num mt-2 text-xl font-bold">{periodFinance.rowCount}</p><p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">finans ve yevmiye satırı · kaynak: uygulama kayıtları. Banka kasası ve gelecek tahminleri hariç.</p></div>
              <div className="col-span-2 flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-3 text-[11px] leading-relaxed text-muted-foreground"><Info className="mt-0.5 size-4 shrink-0 text-amber-600"/>Vergi, komisyon veya iade için ayrı kayıt yoksa bu özette tahmin/uydurma kalem oluşturulmaz. İptal ve iade işaretleri veri modelinde ayrı doğrulanmadığından brüt iş toplamı kayıtlı borçlardan hesaplanır.</div>
            </div>
          </div>
        </>}
      </section>
      {nearby && <section className="rounded-2xl border-2 border-emerald-500/50 bg-emerald-500/10 p-4"><div className="flex items-start gap-3"><MapPin className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-300"/><div className="min-w-0 flex-1"><p className="font-semibold">Şu an {nearby.customer.name} konumuna yakınsınız</p><p className="text-xs text-muted-foreground">Yaklaşık {Math.round(nearby.meters)} metre · konum yalnızca cihazda karşılaştırılır</p><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" disabled={saveJob.isPending} onClick={() => startNearbyJob(nearby.customer)}><HardHat/>Hızlı iş başlat</Button><Button asChild size="sm" variant="secondary"><Link to="/cari/$id" params={{ id: nearby.customer.id }}><Wallet/>Tahsilat al</Link></Button></div></div></div></section>}
      {!focusMode && <section className="rounded-2xl border border-amber-500/30 bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">Gelir tahmini · 30 gün</p><h2 className="mt-1 text-2xl font-bold">{revenueForecast.data ? formatTL(revenueForecast.data.amount) : jobs.isError ? "Tahmin beklemede" : revenueForecast.isError ? "Tahmin oluşturulamadı" : "Hesaplanıyor…"}</h2><p className="mt-1 text-xs text-muted-foreground">{jobs.isError ? "İş kayıtları alınamadı; bağlantı kurulduğunda yeniden deneyin." : revenueForecast.isError ? "Tahmin hesabı tamamlanamadı." : <>Yaklaşık %85 geçmiş hata bandı: {revenueForecast.data ? `${formatTL(revenueForecast.data.low)} – ${formatTL(revenueForecast.data.high)}` : "—"}</>}</p></div><span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-800 dark:text-amber-200">{revenueForecast.data?.sampleJobs ?? 0} tamamlanmış iş verisi</span></div>{(jobs.isError || revenueForecast.isError) && <Button className="mt-3" type="button" size="sm" variant="outline" onClick={() => void (jobs.isError ? jobs.refetch() : revenueForecast.refetch())}><RefreshCw className="size-4"/>Yeniden dene</Button>}<div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">{revenueForecast.data?.weeks.map((week) => <div key={week.label} className="rounded-xl border border-amber-500/15 bg-background/60 p-2.5"><p className="text-[10px] text-muted-foreground">{week.label} · {week.from.slice(5)}</p><p className="num mt-1 text-sm font-semibold">{formatTL(week.amount)}</p></div>)}</div><p className="mt-2 text-[10px] text-muted-foreground">Son 90 gündeki tamamlanmış işlerin müşteri başına sıklığı ve ortalama tutarı kullanılır. Mevsim etkisi yalnızca yeterli geçmiş varsa uygulanır. Bu istatistiksel gösterge garantili gelir veya kesin %85 güven aralığı değildir.</p></section>}
      {!focusMode && monthlyGoalProgress.length > 0 && <section className="rounded-2xl border bg-card p-4"><div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="font-semibold">Bu ay hedeflerin</h2><p className="text-xs text-muted-foreground">Hedefleri Ayarlar’dan düzenleyebilirsin.</p></div><Link to="/ayarlar" className="text-xs font-semibold text-primary">Hedefleri düzenle</Link></div><div className="grid gap-3 sm:grid-cols-3">{monthlyGoalProgress.map((goal) => { const percent = Math.min(100, goal.target > 0 ? goal.current / goal.target * 100 : 0); const tone = percent >= 80 ? "bg-emerald-500" : percent >= 50 ? "bg-amber-500" : "bg-rose-500"; const labelTone = percent >= 80 ? "text-emerald-700 dark:text-emerald-300" : percent >= 50 ? "text-amber-700 dark:text-amber-300" : "text-rose-700 dark:text-rose-300"; const display = (value: number) => goal.money ? formatTL(value) : new Intl.NumberFormat(getAppLocale()).format(value); return <div key={goal.label} className={`goal-progress-card rounded-xl border bg-background/50 p-3 ${percent >= 100 ? "is-complete" : ""}`}><div className="flex justify-between gap-2 text-sm"><span className="font-medium">{goal.label}</span><span className={`num font-semibold ${labelTone}`}>{Math.round(percent)}%</span></div><div role="progressbar" aria-label={`${goal.label} hedefi`} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-secondary"><div className={`h-full ${tone} transition-[width] duration-700`} style={{ width: `${percent}%` }}/></div><p className="num mt-2 text-xs text-muted-foreground">{display(goal.current)} / {display(goal.target)}</p></div>; })}</div></section>}
      <MaintenanceAlerts />
      <section className="dashboard-reveal overflow-hidden rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">İş akışı</p><h2 className="mt-1 text-lg font-bold">Bugünün işleri</h2><p className="text-xs text-muted-foreground">{todayISO()} · seçili usta profili</p></div><Link to="/isler" className="inline-flex min-h-10 items-center gap-1 rounded-xl px-3 text-xs font-semibold text-primary hover:bg-primary/10">Tüm işler <ArrowUpRight className="size-4"/></Link></div>
        {data.todayJobs.length ? <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{data.todayJobs.map((job) => <li key={job.id}><Link to="/isler" className="today-job-alert flex h-full min-h-20 items-center gap-3 rounded-2xl border bg-background/55 p-3 transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><HardHat className="size-5"/></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{job.title}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{job.customer}{job.time ? ` · ${job.time}` : ""}</span></span><span className="max-w-24 shrink-0 truncate rounded-full bg-secondary px-2 py-1 text-[10px] font-semibold">{job.status}</span></Link></li>)}</ul> : <div className="flex flex-col items-center rounded-2xl border border-dashed bg-background/35 px-4 py-6 text-center"><span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground"><CalendarDays className="size-5"/></span><p className="mt-2 text-sm font-semibold">Bugün için planlanmış iş yok</p><p className="mt-1 text-xs text-muted-foreground">Randevu veya iş kaydı eklediğinde günlük planın burada görünür.</p><Button asChild variant="secondary" size="sm" className="mt-3"><Link to="/randevu">Takvimi aç</Link></Button></div>}
      </section>
      {txs.isLoading || exps.isLoading || customers.isLoading || jobs.isLoading || payrollEntries.isLoading || payrollPayments.isLoading || payrollAdvances.isLoading ? <div className="space-y-3" aria-label="Panel verileri yükleniyor" aria-busy="true"><div className="rounded-3xl border bg-card p-4"><Skeleton className="h-5 w-40"/><Skeleton className="mt-4 h-24 w-full"/></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl"/>)}</div><div className="rounded-2xl border bg-card p-4"><Skeleton className="h-5 w-32"/><Skeleton className="mt-4 h-48 w-full"/></div></div> : <>
      <section className={`grid gap-3 ${focusMode ? "grid-cols-1" : "sm:grid-cols-2"}`}>
        {!focusMode && <div className="dashboard-reveal rounded-2xl border bg-card p-4">
          <div className="mb-2 flex items-start justify-between"><div><h2 className="text-sm font-semibold">Bu Hafta</h2><p className="mt-1 text-xs text-muted-foreground">Son 7 gündeki tamamlanan işler</p></div><span className="num rounded-full bg-primary/10 px-2.5 py-1 text-sm font-bold text-primary">{data.weekCount}</span></div>
          <div className="h-40 sm:h-48"><Suspense fallback={<div className="shimmer-skeleton h-full rounded-lg" aria-label="Grafik yükleniyor"/>}><WeeklyChart data={data.weekly} /></Suspense></div>
        </div>}
        <div className="dashboard-reveal rounded-2xl border bg-card p-4"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Hızlı Eylemler</h2><span className="text-[10px] text-muted-foreground">{focusMode ? "Odak görünümü" : "Kısayollar"}</span></div><div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => openJobs("job")} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-secondary text-sm font-medium transition-transform active:scale-95"><HardHat className="size-7 text-primary"/>Yeni İş</button>
          <button type="button" onClick={() => openCustomers()} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-secondary text-sm font-medium transition-transform active:scale-95"><UserPlus className="size-7 text-primary"/>Yeni Müşteri</button>
          <button type="button" onClick={() => openJobs("camera")} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-secondary text-sm font-medium transition-transform active:scale-95"><Camera className="size-7 text-primary"/>İş Fotoğrafı</button>
          <button type="button" onClick={() => setScannerOpen(true)} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-secondary text-sm font-medium transition-transform active:scale-95"><QrCode className="size-7 text-primary"/>QR Tara</button>
        </div></div>
      </section>
      {!focusMode && <section aria-label="Araçlar" className="flex flex-wrap gap-2"><Link to="/hesaplayici" className="inline-flex min-h-11 items-center gap-2 rounded-xl border bg-card px-3 text-sm font-semibold transition hover:border-primary/40 hover:bg-primary/5"><WalletCards className="size-4 text-primary"/>Maliyet hesaplayıcı</Link></section>}
      {!focusMode && <section className="dashboard-reveal rounded-2xl border bg-card p-4"><div className="mb-3 flex items-center justify-between"><div><h2 className="text-sm font-semibold">Son Hareketler</h2><p className="text-xs text-muted-foreground">İşler, tahsilatlar ve giderler</p></div><Link to="/isler" className="flex items-center gap-1 text-xs font-semibold text-primary">Tümünü gör <ArrowUpRight className="size-3.5"/></Link></div>
        {data.activity.length ? <ul className="dashboard-stagger-list space-y-1">{data.activity.map((item) => <SwipeActionRow key={`${item.kind}-${item.id}`} className={newActivityKey === `${item.kind}-${item.id}` ? "dashboard-new-activity" : ""} label="Aç" onAction={() => void navigate({ to: item.kind === "job" ? "/isler" : item.kind === "expense" ? "/giderler" : "/cari" })}><span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${activityTone(item.kind)}`}>{item.kind === "job" ? <HardHat className="size-4"/> : item.kind === "expense" ? <TrendingDown className="size-4"/> : <Wallet className="size-4"/>}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{item.title}</p><p className="flex items-center gap-1 text-[10px] text-muted-foreground"><Clock3 className="size-3"/>{relativeTime(item.date)}</p></div><span className={`num whitespace-nowrap text-xs font-semibold ${item.kind === "expense" ? "text-destructive" : "text-foreground"}`}>{item.kind === "expense" ? "−" : item.kind === "job" ? "" : "+"}{formatTL(item.amount)}</span></SwipeActionRow>)}</ul> : <div className="dashboard-empty-state"><span className="dashboard-empty-icon"><ClipboardList className="size-5"/></span><div><p className="font-semibold">Henüz hareket yok</p><p className="mt-1 text-sm text-muted-foreground">İlk iş, tahsilat veya gider kaydınızı eklediğinizde burada görünecek.</p></div></div>}
      </section>}
      {data.overdue.length > 0 && (
        <div className="rounded-2xl border border-destructive/50 bg-destructive/10 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-destructive">
            <AlertTriangle className="size-4" /> Vadesi geçmiş alacaklar
          </div>
          {data.overdue.slice(0, 3).map(({ c, overdue }) => (
            <div key={c.id} className="flex items-center gap-2 border-b border-destructive/15 py-2"><Link to="/cari/$id" params={{ id: c.id }} className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</Link><span className="num whitespace-nowrap text-sm font-semibold text-destructive">{formatTL(overdue)}</span>{c.phone && <Button size="icon" variant="secondary" className="size-9" onClick={() => openWhatsApp(c.phone!, `Merhaba ${c.name}, ${formatTL(overdue)} tutarında vadesi geçmiş bakiyeniz bulunuyor. Uygun olduğunuzda ödeme bilgisini paylaşabilir misiniz?`)} aria-label={`${c.name} için WhatsApp ödeme hatırlatması`}><MessageCircle/></Button>}</div>
          ))}
        </div>
      )}

      {!focusMode && <section className="dashboard-reveal grid gap-4 lg:grid-cols-2">
      <div className="dashboard-chart-card rounded-2xl border bg-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2"><h2 className="mb-1 text-sm font-semibold">Son 6 ay · finansal akış</h2>
          <FinancialSparkline values={data.bars.map(row=>Number(row["Net nakit"]))}/></div>
        <p className="mb-3 text-xs text-muted-foreground">Alacak, tahsilat, gider, yevmiye, avans ve net nakit (TRY)</p>
        {data.bars.every((row) => row.Alacak === 0 && row.Tahsilat === 0 && row.Gider === 0 && row.Yevmiye === 0 && row.Avans === 0 && row["Yevmiye ödemesi"] === 0) ? (
          <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed bg-background/40 px-4 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground"><TrendingUp className="size-5" /></span>
            <p className="mt-3 text-sm font-semibold">Henüz grafik verisi yok</p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">Son altı ayda kaydedilmiş gelir veya gider oluştuğunda aylık karşılaştırma burada görünür. Geleceğe ait aylar da grafiğe eklenmez.</p>
            <Link to="/giderler" className="mt-3 inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold text-primary hover:bg-primary/10">İlk gider kaydını ekle</Link>
          </div>
        ) : (
          <div className="h-48">
            <Suspense fallback={<div className="shimmer-skeleton h-full rounded-lg" aria-label="Grafik yükleniyor"/>}><FinanceChart data={data.bars} /></Suspense>
          </div>
        )}
      </div>

      <div className="dashboard-chart-card rounded-2xl border bg-card p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold">Gider dağılımı</h2>
        {data.byCat.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Bu ay gider yok</p>
        ) : (
          <div className="flex items-center gap-4">
            <div className="size-36 shrink-0">
              <Suspense fallback={<div className="shimmer-skeleton h-full rounded-lg" aria-label="Grafik yükleniyor"/>}><ExpenseChart data={data.byCat} colors={COLORS} /></Suspense>
            </div>
            <ul className="flex-1 space-y-1.5 text-sm">
              {data.byCat.map((c, i) => (
                <li key={c.name} className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                  {c.name}
                  <span className="num ml-auto">{formatTL(c.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      </section>}

      </>}
      {scannerOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"><div className="w-full max-w-lg rounded-2xl border bg-card p-4"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">QR kodu tara</h2><Button variant="ghost" size="sm" onClick={() => setScannerOpen(false)}>Kapat</Button></div><CodeScanner onRead={() => { setScannerOpen(false); toast.success("QR kodu okundu."); }} onClose={() => setScannerOpen(false)}/></div></div>}
      </details>
    </div>
  );
}

function readCachedRates(): { value: Awaited<ReturnType<typeof getLiveCurrencyRates>>; savedAt: number } | undefined {
  if (typeof window === "undefined") return undefined;
  try { const value = JSON.parse(localStorage.getItem("saha.market-rates.v1") ?? "null") as { value?: Awaited<ReturnType<typeof getLiveCurrencyRates>>; savedAt?: number } | null; return value?.value && typeof value.savedAt === "number" ? { value: value.value, savedAt: value.savedAt } : undefined; } catch { return undefined; }
}
function relativeTime(value: string) {
  const parsed = Date.parse(value.length === 10 ? `${value}T12:00:00` : value);
  if (!Number.isFinite(parsed)) return "zaman bilgisi yok";
  const mins = Math.max(0, Math.floor((Date.now() - parsed) / 60_000));
  if (mins < 1) return "şimdi";
  if (mins < 60) return `${mins} dk önce`;
  const hours = Math.floor(mins / 60); if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24); return `${days} gün önce`;
}
function intervalText(seconds: number) {
  if (seconds <= 60) return "dakikada bir";
  if (seconds < 86_400) return "saatte bir";
  return "günde bir";
}
function activityTone(kind: string) { return kind === "job" ? "bg-sky-500/10 text-sky-600" : kind === "expense" ? "bg-rose-500/10 text-rose-600" : kind === "payment" ? "bg-emerald-500/10 text-emerald-600" : "bg-amber-500/10 text-amber-600"; }
function SummaryCard({ label, value, helper, tone }: { label: string; value: number; helper: string; tone: string }) {
  return <div className="dashboard-stat-card min-w-0 rounded-2xl border bg-background/70 p-3 sm:p-4">
    <p className="text-xs font-semibold text-muted-foreground">{label}</p>
    <p className={`num mt-2 break-words text-xl font-bold sm:text-2xl ${tone}`}><AnimatedNumber value={formatTL(value)} /></p>
    <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{helper}</p>
  </div>;
}
