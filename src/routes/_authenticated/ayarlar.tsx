import { APP_VERSION } from "@/config/app";
import { SettingsFinder } from "@/components/app/SettingsFinder";
import { LocalDataStatus } from "@/components/app/LocalDataStatus";
import { getAppLocale } from "@/lib/locale";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save, UserPlus, LogOut, Fingerprint, LockKeyhole, Award, Link2, Loader2, Plus, X, ShieldCheck, CheckCircle2, ArchiveRestore, Star, Trash2, Activity, RefreshCw, Gift, Search, UsersRound, BadgePercent, ArrowUpRight, CircleDollarSign, UserRoundCog, Copy, SlidersHorizontal, ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { IbanInput } from "@/components/app/IbanInput";
import { Textarea } from "@/components/ui/textarea";
import { InstallButton } from "@/components/app/InstallButton";
import { DiagnosticReport } from "@/components/app/DiagnosticReport";
import { useMe } from "@/hooks/use-me";
import { APP_NAME } from "@/config/app";
import { clearClientStorage, userCacheKey } from "@/lib/security/appGuard";
import { useRecords, useSaveRecord, pageHead, type Payload } from "@/lib/work";
import { useCustomers, useExpenses, useTemplates, useUpsert, useTransactions } from "@/lib/data";
import { createApprentice } from "@/lib/team.functions";
import { savePin, savePattern, registerBiometric } from "@/lib/device-lock";
import { PatternGrid } from "@/components/app/PatternGrid";
import { supabase } from "@/integrations/supabase/client";
import { todayISO, formatTL } from "@/lib/finance";
import { clear as clearIdb } from "idb-keyval";
import { clearBankKeyCache } from "@/lib/bank";
import { pendingCount, flushQueue } from "@/lib/offline";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { LanguageSelect, useLanguage } from "@/lib/language";
import { SoundEffectsSetting } from "@/components/app/SoundEffectsSetting";
import { feedback } from "@/utils/feedback";
import { getMotion, setMotion, type MotionMode } from "@/lib/motion";
import { defaultBrandMark, useAppBranding, useSaveAppLogo } from "@/lib/app-branding";
import { AppearancePreferences } from "@/components/app/AppearancePreferences";
import { authRedirectTo } from "@/lib/auth-redirect";

type AuthTraceRow = { event: string; user: boolean; time: string };
function readAuthTrace(): AuthTraceRow[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem("saha-auth-trace") ?? "[]");
    return Array.isArray(rows) ? rows.slice(-30) as AuthTraceRow[] : [];
  } catch { return []; }
}
import { saveFile } from "@/lib/file-transfer";
import { exportPersonalPdf } from "@/lib/personal-data-pdf";
export const Route = createFileRoute("/_authenticated/ayarlar")({
  head: () => pageHead("Ayarlar", "Ekip, mesaj şablonları ve cihaz güvenliği."),
  component: Settings,
});
async function exportPersonalData(payload: Record<string, unknown>, format: "json" | "pdf") {
  try {
    const json = JSON.stringify(payload, null, 2);
    if (json.length > 20_000_000) throw new Error("Dışa aktarma 20 MB sınırını aşıyor. Verileri bölümler halinde indirin.");
    const fileName = `yevmiye-verilerim-${new Date().toISOString().slice(0, 10)}.${format}`;
    if (format === "json") await saveFile(new Blob([json], { type: "application/json;charset=utf-8" }), fileName, true);
    else await exportPersonalPdf(payload, fileName);
    toast.success("Veri dışa aktarma indirildi.");
  } catch (error) { toast.error(error instanceof Error ? error.message : "Veriler dışa aktarılamadı."); }
}
function Settings() {
  const me = useMe();
  const allWorkData = useQuery({ queryKey: ["privacy-export", me.data?.id], enabled: Boolean(me.data?.id), networkMode: "always", queryFn: async () => { const { data, error } = await supabase.from("work_records").select("*").order("created_at"); if (error) throw error; return data ?? []; } });
  const { t } = useLanguage();
  const settings = useRecords("settings");
  const jobs = useRecords("job");
  const txs = useTransactions();
  const customers = useCustomers();
  const expenses = useExpenses();
  const templates = useTemplates();
  const updateTemplate = useUpsert("message_templates");
  const save = useSaveRecord("settings");
  const create = createApprentice;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [form, setForm] = useState<Payload>({ business: APP_NAME, target: 0 });
  const [pin, setPin] = useState("");
  const [pattern, setPattern] = useState("");
  const [patternConfirm, setPatternConfirm] = useState("");
  const [patternStep, setPatternStep] = useState<"create" | "confirm">("create");
  const [team, setTeam] = useState({ username: "", password: "", name: "" });
  const [busy, setBusy] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [fieldMode, setFieldMode] = useState(() => { try { return localStorage.getItem("saha-field-mode") === "sunlight"; } catch { return false; } });
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem("saha-theme") ?? "ocean"; } catch { return "ocean"; } });
  const [appMode, setAppMode] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("app_theme") ?? localStorage.getItem("saha-app-mode");
      return saved && ["atolye", "atolye-acik", "obsidian", "emerald", "soft-light"].includes(saved) ? saved : "atolye";
    } catch { return "atolye"; }
  });
  const [animationMode, setAnimationMode] = useState<MotionMode>(() => getMotion());
  const [authTrace, setAuthTrace] = useState<AuthTraceRow[]>(() => readAuthTrace());
  const [remindersEnabled, setRemindersEnabled] = useState(() => { try { return localStorage.getItem("saha-reminders-enabled") !== "false"; } catch { return false; } });
  const [usageTrackingEnabled, setUsageTrackingEnabled] = useState(() => { try { return localStorage.getItem("saha-usage-tracking-enabled") !== "false"; } catch { return false; } });
  const settingsRecord = settings.data?.find((row) => row.payload.key !== "navigation-preferences");
  useEffect(() => {
    if (settingsRecord) setForm(settingsRecord.payload);
  }, [settingsRecord]);
  useEffect(() => {
    void pendingCount()
      .then(setCount)
      .catch(() => {});
  }, []);
  useEffect(() => {
    document.documentElement.dataset.fieldMode = fieldMode ? "sunlight" : "standard";
    try { localStorage.setItem("saha-field-mode", fieldMode ? "sunlight" : "standard"); } catch { /* device storage can be disabled */ }
  }, [fieldMode]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("saha-theme", theme); } catch { /* browser storage can be disabled */ }
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() || "#4fd1b5";
  }, [theme]);
  useEffect(() => {
    document.documentElement.dataset.appTheme = appMode;
    document.documentElement.dataset.appMode = appMode === "soft-light" || appMode === "atolye-acik" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", document.documentElement.dataset.appMode === "dark");
    try { localStorage.setItem("app_theme", appMode); localStorage.setItem("saha-app-mode", appMode); } catch { /* device storage can be disabled */ }
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = appMode === "atolye" ? "oklch(.19 .006 70)" : appMode === "atolye-acik" ? "oklch(.965 .01 85)" : appMode === "soft-light" ? "#f4f6f9" : appMode === "emerald" ? "#09251f" : "#070b14";
  }, [appMode]);
  useEffect(() => {
    const syncMotion = (event: Event) => setAnimationMode((event as CustomEvent<MotionMode>).detail);
    window.addEventListener("motion-change", syncMotion);
    return () => window.removeEventListener("motion-change", syncMotion);
  }, []);
  useEffect(() => {
    const updateTrace = () => setAuthTrace(readAuthTrace());
    window.addEventListener("saha-auth-trace-updated", updateTrace);
    return () => window.removeEventListener("saha-auth-trace-updated", updateTrace);
  }, []);
  const completed = (jobs.data ?? []).filter((j) => j.payload.status === "Tamamlandı").length;
  const premiumEnd = me.data?.premiumExpiresAt ? new Date(me.data.premiumExpiresAt) : null;
  const validPremiumEnd = premiumEnd && Number.isFinite(premiumEnd.getTime());
  const income = (txs.data ?? [])
    .filter((t) => t.kind === "payment" && t.occurred_on.startsWith(todayISO().slice(0, 7)))
    .reduce((s, t) => s + t.amount, 0);
  return (
    <div id="settings-content" className="space-y-6">
      <SettingsFinder />
      <LocalDataStatus />
      <div className="flex items-center justify-between gap-3"><h1 className="text-2xl font-bold">{t("Ayarlar")}</h1><LanguageSelect/></div>
      <div className="border-b pb-4">
        <p className="font-semibold">
          {me.data?.profile?.display_name || me.data?.profile?.username}
        </p>
        <p className="text-sm text-muted-foreground">{me.data?.isUsta ? "Usta" : "Çırak"}</p>
      </div>
      <section aria-label="Abonelik durumu" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4"><div><h2 className="font-semibold">Abonelik durumu</h2><p className="mt-1 text-sm">{me.data?.hasFullAccess ? "Premium etkin" : "Ücretsiz plan etkin"}</p>{validPremiumEnd && <p className="mt-1 text-xs text-muted-foreground">Erişim bitişi: {premiumEnd.toLocaleDateString("tr-TR", { year: "numeric", month: "long", day: "numeric" })}</p>}</div><div className="flex flex-wrap gap-2"><Link to="/premium" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground">Plan ayrıntıları <ArrowUpRight className="size-4"/></Link><a href="https://play.google.com/store/account/subscriptions" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium">Google Play fatura / iptal <ArrowUpRight className="size-4"/></a></div></section>
      <section className="space-y-2 rounded-2xl border bg-card p-4"><h2 className="font-semibold">Hakkında ve destek</h2><p className="text-sm text-muted-foreground">Bu uygulama banka, ödeme kuruluşu veya finansal danışman değildir.</p><div className="flex flex-wrap gap-2 text-sm"><a className="rounded-lg border px-3 py-2" href={`mailto:abdullahkurban670@gmail.com?subject=${encodeURIComponent("Yevmiyelerim geri bildirim")}&body=${encodeURIComponent(`Cihaz: ${typeof navigator !== "undefined" ? navigator.userAgent : "Bilinmiyor"}\nUygulama: ${APP_VERSION}`)}`}>Geri bildirim / Sorun bildir</a><Link className="rounded-lg border px-3 py-2" to="/gizlilik">Gizlilik</Link><Link className="rounded-lg border px-3 py-2" to="/kullanim-sartlari">Kullanım şartları</Link><Link className="rounded-lg border px-3 py-2" to="/hesap-sil">Hesap silme</Link><a className="rounded-lg border px-3 py-2" href="https://play.google.com/store/account/subscriptions" target="_blank" rel="noopener noreferrer">Abonelik yönetimi</a></div><p className="text-xs text-muted-foreground">Sürüm {APP_VERSION} · Destek: abdullahkurban670@gmail.com</p></section>
      <ThemeSettings value={theme} onChange={(accent) => { setTheme(accent); if (appMode === "atolye" || appMode === "atolye-acik") setAppMode(appMode === "atolye-acik" ? "soft-light" : "obsidian"); }} mode={appMode} onModeChange={setAppMode} animationMode={animationMode} onAnimationModeChange={(mode) => { setAnimationMode(mode); setMotion(mode); toast.success(`Hareket: ${mode === "full" ? "Tam" : mode === "subtle" ? "Sade" : "Kapalı"}`); }} />
      <details className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">Oturum tanı kaydı ({authTrace.length})</summary><ol className="mt-3 max-h-64 space-y-1 overflow-auto font-mono text-xs">{[...authTrace].reverse().map((row, index) => <li key={`${row.time}-${row.event}-${index}`}>{new Date(row.time).toLocaleString("tr-TR")} · {row.event} · kullanıcı {row.user ? "var" : "yok"}</li>)}</ol>{authTrace.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Henüz oturum olayı kaydedilmedi.</p>}</details>
      <AppearancePreferences theme={appMode} onThemeChange={setAppMode} />
      <section aria-live="polite" className="motion-preview rounded-2xl border bg-card p-4">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Canlı hareket önizlemesi</h2><span className="text-xs text-muted-foreground">{animationMode === "full" ? "Tam" : animationMode === "subtle" ? "Sade" : "Kapalı"}</span></div>
        <div className={`motion-preview-stage motion-preview-${animationMode} flex min-h-20 items-center gap-3 rounded-xl border bg-background p-3`}><span className="motion-preview-orb size-8 shrink-0 rounded-full bg-primary"/><div className="motion-preview-card h-10 flex-1 rounded-lg border bg-card"/><span className="text-xs text-muted-foreground">Modu değiştirerek farkı görün</span></div>
      </section>
      <BrowserPermissionSettings />
      {me.data?.isAdmin && <AdminAppBranding />}
      {me.data?.isAdmin && <AuthorizedAccounts />}
      {me.data?.isAdmin && <AdminUsageDashboard />}
      {me.data?.email.toLocaleLowerCase("en-US") === "abdullahkurban670@gmail.com" && !me.data.isAdmin && <section role="alert" className="space-y-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-amber-600"/><div><h2 className="font-semibold">Yönetici yetkisi doğrulanamadı</h2><p className="mt-1 text-sm text-muted-foreground">Oturum açık, ancak yönetici araçları için Supabase hesabının e-postası doğrulanmış ve yetki kaydı etkin olmalı. Yönetici hesabı normal giriş bilgileriyle veya hesabın bağlı olduğu Google hesabıyla açılır; ayrı bir yönetici parolası yoktur.</p><p className="mt-2 text-xs text-muted-foreground">{me.data.accessCheckError ? "Yetki doğrulama servisine ulaşılamadı. Veritabanı migration’ı veya bağlantı kontrol edilmeli." : "Hesap doğrulaması yanıt verdi fakat yönetici rolü dönmedi. E-posta doğrulaması ve 0023_user_access_and_premium migration’ındaki yetkili e-posta kaydı kontrol edilmeli."}</p><p className="mt-1 break-all text-[11px] text-muted-foreground">Oturum e-postası: {me.data.email}</p></div></div><Button type="button" variant="outline" size="sm" onClick={() => void me.refetch()} disabled={me.isFetching}><RefreshCw className={`mr-2 size-4 ${me.isFetching ? "animate-spin" : ""}`}/>Yönetici yetkisini yeniden kontrol et</Button></section>}
      <section className="space-y-2 rounded-2xl border bg-card p-4"><h2 className="font-semibold">Özelliklere erişim</h2><p className="text-sm text-muted-foreground">Bu çalışma alanındaki özellikler hesabınızın ve yöneticinizin erişim izinlerine göre kullanılabilir.</p></section>
      <section className="space-y-3 rounded-2xl border bg-card p-4"><div><h2 className="font-semibold">Kişisel verilerim</h2><p className="text-sm text-muted-foreground">Uygulama kayıtlarınız ve hesabınızın erişebildiği cari/finans verileri RLS korumasıyla okunup bu cihaza indirilir.</p></div><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={allWorkData.isLoading || allWorkData.isError || customers.isLoading || customers.isError || txs.isLoading || txs.isError || expenses.isLoading || expenses.isError || templates.isLoading || templates.isError || settings.isLoading || settings.isError} onClick={() => void exportPersonalData({ account: { id: me.data?.id, email: me.data?.email, profile: me.data?.profile }, exportedAt: new Date().toISOString(), workRecords: allWorkData.data ?? [], customers: customers.data ?? [], transactions: txs.data ?? [], expenses: expenses.data ?? [], settings: settings.data ?? [], messageTemplates: templates.data ?? [] }, "json")}>JSON indir</Button><Button type="button" variant="outline" disabled={allWorkData.isLoading || allWorkData.isError || customers.isLoading || customers.isError || txs.isLoading || txs.isError || expenses.isLoading || expenses.isError || templates.isLoading || templates.isError || settings.isLoading || settings.isError} onClick={() => void exportPersonalData({ account: { id: me.data?.id, email: me.data?.email, profile: me.data?.profile }, exportedAt: new Date().toISOString(), workRecords: allWorkData.data ?? [], customers: customers.data ?? [], transactions: txs.data ?? [], expenses: expenses.data ?? [], settings: settings.data ?? [], messageTemplates: templates.data ?? [] }, "pdf")}>PDF indir</Button><Link to="/hesap-sil" className="inline-flex min-h-10 items-center rounded-xl border border-destructive/40 px-4 text-sm font-medium text-destructive hover:bg-destructive/10">Hesabımı ve verilerimi sil</Link></div>{(allWorkData.isError || customers.isError || txs.isError || expenses.isError || templates.isError || settings.isError) && <p role="alert" className="text-xs text-destructive">Bazı kayıtlar yüklenemedi; veri bütünlüğü için dışa aktarma kapatıldı.</p>}</section>
      <section className="flex items-center justify-between gap-4 rounded-2xl border bg-card p-4"><div><h2 className="font-semibold">Randevu ve taksit bildirimleri</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Yalnızca kendi oluşturduğunuz vade/randevu hatırlatmalarıdır; reklam gönderilmez. Kapalıyken sistem bildirimi gösterilmez.</p></div><input aria-label="Randevu ve taksit bildirimlerini aç" type="checkbox" checked={remindersEnabled} onChange={(event) => { const enabled = event.target.checked; setRemindersEnabled(enabled); try { localStorage.setItem("saha-reminders-enabled", String(enabled)); } catch { toast.error("Bildirim tercihi bu cihazda kaydedilemedi."); } }} /></section>
      <section className="flex items-center justify-between gap-4 rounded-2xl border bg-card p-4"><div><h2 className="font-semibold">Yerel kullanım istatistikleri</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Bölümlerde geçirilen süre yalnızca bu cihazda tutulur; kapatınca kaydedilmiş kullanım özeti de silinir.</p></div><input aria-label="Yerel kullanım istatistiklerini aç" type="checkbox" checked={usageTrackingEnabled} onChange={(event) => { const enabled = event.target.checked; setUsageTrackingEnabled(enabled); try { localStorage.setItem("saha-usage-tracking-enabled", String(enabled)); if (!enabled && me.data?.id) { localStorage.removeItem(userCacheKey(me.data.id, "usage")); localStorage.removeItem(`saha-usage:${me.data.id}`); } } catch { toast.error("Kullanım tercihi bu cihazda kaydedilemedi."); } window.dispatchEvent(new CustomEvent("saha-usage-tracking", { detail: enabled })); }} /></section>
      <InstallButton />
      {me.data?.isUsta && (
        <>
          <DataHealth customers={customers.data ?? []} expenses={expenses.data ?? []} />
          <UsageStats userId={me.data.id} />
          <AuditHistory />
          <section className="space-y-3">
            <AccessibilitySettings />
            <SoundEffectsSetting />
            <NavigationSettings />
            <BusinessHoursSettings value={String(form.working_hours_json ?? "")} onChange={(value) => setForm({ ...form, working_hours_json: value })}/>
            <h2 className="font-semibold">İşletme</h2>
            <label className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border bg-card p-3"><span><span className="block font-semibold">Saha modu · yüksek kontrast</span><span className="text-xs text-muted-foreground">Güneş ışığında daha net metin ve kenarlıklar</span></span><input type="checkbox" checked={fieldMode} onChange={(e) => setFieldMode(e.target.checked)}/></label>
            <Label htmlFor="business">Makbuz işletme adı</Label>
            <Input
              id="business"
              value={String(form.business ?? "")}
              onChange={(e) => setForm({ ...form, business: e.target.value })}
            />
            {([
              ["address", "Makbuz adresi"],
              ["phone", "İşletme telefonu"],
              ["tax", "Vergi dairesi / numarası"],
              ["iban", "IBAN"],
            ] as const).map(([k, l]) => (
              <div className="space-y-2" key={k}>
                <Label htmlFor={k}>{l}</Label>
                {k === "iban" ? <IbanInput id={k} value={String(form[k] ?? "")} onChange={(value) => setForm({ ...form, [k]: value })}/> : <Input id={k} value={String(form[k] ?? "")} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />}
              </div>
            ))}
            <BusinessProfilesSettings />
            <Label htmlFor="target">Aylık ciro hedefi (TL)</Label>
            <Input
              id="target"
              type="number"
              min="0"
              value={String(form.target ?? 0)}
              onChange={(e) => setForm({ ...form, target: Number(e.target.value) })}
            />
            <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="monthly-jobs-target">Aylık tamamlanan iş hedefi</Label><Input id="monthly-jobs-target" type="number" min="0" step="1" value={String(form.monthly_jobs_target ?? 0)} onChange={(e) => setForm({ ...form, monthly_jobs_target: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}/></div><div className="space-y-2"><Label htmlFor="monthly-customers-target">Aylık yeni müşteri hedefi</Label><Input id="monthly-customers-target" type="number" min="0" step="1" value={String(form.monthly_customers_target ?? 0)} onChange={(e) => setForm({ ...form, monthly_customers_target: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}/></div></div>
            <Button
              disabled={save.isPending}
              onClick={() => save.mutate({ id: settingsRecord?.id, payload: form })}
            >
              <Save />
              Kaydet
            </Button>
          </section>
          <LaunchReadinessChecklist
            value={String(form.launch_checklist_v1 ?? "")}
            onChange={(value) => setForm((current) => ({ ...current, launch_checklist_v1: value }))}
              onSave={() => save.mutate({ id: settingsRecord?.id, payload: form })}
            saving={save.isPending}
          />
          <section className="space-y-3 border-t pt-5">
            <h2 className="font-semibold">Çırak / eleman hesabı</h2>
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  await create({ data: team });
                  setTeam({ username: "", password: "", name: "" });
                  toast.success("Çırak hesabı açıldı");
                  qc.invalidateQueries();
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Hesap açılamadı");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Label htmlFor="member-name">Ad Soyad</Label>
              <Input
                id="member-name"
                value={team.name}
                onChange={(e) => setTeam({ ...team, name: e.target.value })}
                required
              />
              <Label htmlFor="member-u">Kullanıcı adı</Label>
              <Input
                id="member-u"
                value={team.username}
                onChange={(e) => setTeam({ ...team, username: e.target.value })}
                required
              />
              <Label htmlFor="member-p">Şifre</Label>
              <Input
                id="member-p"
                type="password"
                autoComplete="new-password"
                minLength={12}
                value={team.password}
                onChange={(e) => setTeam({ ...team, password: e.target.value })}
                required
              />
              <Button disabled={busy}>
                <UserPlus />
                Hesap oluştur
              </Button>
            </form>
          </section>
          <section className="space-y-3 border-t pt-5">
            <h2 className="font-semibold">Mesaj şablonları</h2>
            {templates.data?.map((t) => (
              <TemplateEditor
                key={t.id}
                template={t}
                onSave={(body) => updateTemplate.mutate({ id: t.id, body })}
              />
            ))}
          </section>
          <section className="space-y-3 border-t pt-5">
            <h2 className="font-semibold">Başarılar</h2>
            <div className="flex items-center gap-3">
              <Award className={completed >= 100 ? "text-primary" : "text-muted-foreground"} />
              <div>
                <p>100. İş Tamamlandı</p>
                <p className="text-xs text-muted-foreground">{completed} / 100</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Award
                className={
                  Number(form.target) > 0 && income >= Number(form.target)
                    ? "text-primary"
                    : "text-muted-foreground"
                }
              />
              <div>
                <p>Aylık Ciro Hedefi</p>
                <p className="text-xs text-muted-foreground">
                  {formatTL(income)} / {formatTL(Number(form.target ?? 0))}
                </p>
              </div>
            </div>
          </section>
        </>
      )}
      <section className="space-y-3 border-t pt-5">
        <h2 className="font-semibold">Giriş yöntemlerini bağla</h2>
        <p className="text-sm text-muted-foreground">Eski hesabınla giriş yaptıktan sonra Google veya Apple hesabını buradan bağlayabilirsin. Bağladığında mevcut kayıtların aynı hesapta kalır.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={linkBusy} onClick={async () => {
            setLinkBusy(true);
            const { error } = await supabase.auth.linkIdentity({ provider: "google", options: { redirectTo: authRedirectTo("/auth/callback"), queryParams: { prompt: "select_account" } } });
            if (error) { toast.error("Google hesabı bağlanamadı. Supabase sağlayıcı ve hesap bağlama ayarlarını kontrol edin."); setLinkBusy(false); }
          }}>
            {linkBusy ? <Loader2 className="animate-spin"/> : <Link2/>}Google hesabını bağla
          </Button>
          <Button variant="outline" disabled={linkBusy} onClick={async () => {
            setLinkBusy(true);
            const { error } = await supabase.auth.linkIdentity({ provider: "apple", options: { redirectTo: authRedirectTo("/auth/callback"), scopes: "email name" } });
            if (error) { toast.error("Apple hesabı bağlanamadı. Supabase sağlayıcı ve hesap bağlama ayarlarını kontrol edin."); setLinkBusy(false); }
          }}>
            {linkBusy ? <Loader2 className="animate-spin"/> : <Link2/>}Apple hesabını bağla
          </Button>
        </div>
      </section>
      <section className="space-y-3 border-t pt-5">
        <h2 className="font-semibold">Cihaz kilidi</h2>
        <Label htmlFor="pin">4 haneli PIN</Label>
        <Input
          id="pin"
          type="password"
          inputMode="numeric"
          maxLength={4}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={async () => {
              if (!me.data) return;
              try {
                await savePin(me.data.id, pin);
                setPin("");
                toast.success("PIN etkinleştirildi");
                window.dispatchEvent(new Event("saha-lock"));
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "PIN kaydedilemedi");
              }
            }}
          >
            <LockKeyhole />
            PIN etkinleştir
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              if (!me.data) return;
              try {
                await registerBiometric(me.data.id);
                toast.success("Biyometrik cihaz kilidi etkinleştirildi");
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Cihaz desteklemiyor");
              }
            }}
          >
            <Fingerprint />
            FaceID / Parmak izi
          </Button>
          <Button type="button" variant="secondary" onClick={() => { setPattern(""); setPatternConfirm(""); setPatternStep("create"); }}>
            Desen kilidi kur
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              if (me.data) {
                localStorage.removeItem("saha-lock:" + me.data.id);
                localStorage.removeItem("saha-pattern:" + me.data.id);
                localStorage.removeItem("saha-biometric:" + me.data.id);
                toast.success("Cihaz kilidi kapatıldı");
              }
            }}
          >
            Kilidi kapat
          </Button>
        </div>
        <div className="space-y-3 rounded-2xl border bg-card/60 p-4">
          <div><p className="font-medium">Güvenlik deseni</p><p className="text-xs text-muted-foreground">En az 4 farklı noktayı birleştirin. Desen cihazda tuzlanmış özet olarak saklanır.</p></div>
          <PatternGrid value={patternStep === "create" ? pattern : patternConfirm} onChange={patternStep === "create" ? setPattern : setPatternConfirm} label={patternStep === "create" ? "Yeni güvenlik deseni" : "Güvenlik desenini doğrula"}/>
          <p aria-live="polite" className="text-center text-xs text-muted-foreground">{patternStep === "create" ? "Yeni deseni çizin" : "Aynı deseni tekrar çizin"}</p>
          <div className="flex justify-center gap-2"><Button type="button" variant="ghost" onClick={() => { if (patternStep === "confirm") { setPattern(""); setPatternStep("create"); } setPatternConfirm(""); }}>Temizle</Button><Button type="button" disabled={(patternStep === "create" ? pattern : patternConfirm).length < 4} onClick={async () => {
            if (patternStep === "create") { setPatternStep("confirm"); return; }
            if (!me.data || pattern !== patternConfirm) { toast.error("Desenler aynı değil; yeniden deneyin."); setPattern(""); setPatternConfirm(""); setPatternStep("create"); return; }
            try { await savePattern(me.data.id, pattern); setPattern(""); setPatternConfirm(""); setPatternStep("create"); toast.success("Desen kilidi etkinleştirildi"); window.dispatchEvent(new Event("saha-lock")); }
            catch (error) { toast.error(error instanceof Error ? error.message : "Desen kaydedilemedi"); }
          }}>{patternStep === "create" ? "Devam et" : "Deseni etkinleştir"}</Button></div>
        </div>
        <p className="text-xs text-muted-foreground">
          Cihaz kilidi bu cihazdaki oturuma ek koruma sağlar; başka cihazlarda hesabınla yeniden doğrulama gerekir.
        </p>
      </section>
      <section className="space-y-2 border-t pt-5">
        <h2 className="font-semibold">Senkronizasyon</h2>
        <p className="text-sm text-muted-foreground">Bekleyen kayıt: {count}</p>
        <Button
          variant="secondary"
          onClick={async () => {
            await flushQueue();
            setCount(await pendingCount());
            qc.invalidateQueries();
          }}
        >
          Bekleyenleri gönder
        </Button>
      </section>
      <Button
        variant="destructive"
        className="w-full"
        onClick={async () => {
          await supabase.auth.signOut();
          clearClientStorage();
          qc.clear();
          clearBankKeyCache(me.data?.id);
          await Promise.allSettled([clearIdb()]);
          navigate({ to: "/auth" });
        }}
      >
        <LogOut />
        Çıkış yap
      </Button>
      <DiagnosticReport />
    </div>
  );
}

function AdminAppBranding() {
  const input = useRef<HTMLInputElement>(null);
  const branding = useAppBranding();
  const saveLogo = useSaveAppLogo();
  const imageUrl = branding.data || defaultBrandMark;
  const onFile = async (file?: File) => {
    if (!file) return;
    try { await saveLogo.mutateAsync(file); toast.success("Uygulama logosu güncellendi."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Logo kaydedilemedi. Yeniden deneyin."); }
    if (input.current) input.current.value = "";
  };
  return <section className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4 sm:p-5">
    <img src={imageUrl} alt="Uygulama logosu" className="size-16 rounded-2xl border object-cover shadow-lg shadow-primary/10" onError={(event) => { event.currentTarget.src = defaultBrandMark; }}/>
    <div className="min-w-48 flex-1"><h2 className="font-semibold">Uygulama logosu</h2><p className="mt-1 text-sm text-muted-foreground">Yeni logo uygulama menüsünde ve giriş ekranlarında görünür. PNG, JPEG veya WebP · en fazla 2 MB.</p></div>
    <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Yeni uygulama logosu seç" onChange={(event) => void onFile(event.currentTarget.files?.[0])}/>
    <Button type="button" variant="outline" disabled={saveLogo.isPending} onClick={() => input.current?.click()}><ImagePlus className="mr-2 size-4"/>{saveLogo.isPending ? "Kaydediliyor…" : "Logoyu değiştir"}</Button>
    {branding.data && <Button type="button" variant="ghost" disabled={saveLogo.isPending} onClick={async () => { try { await saveLogo.mutateAsync(null); toast.success("Varsayılan uygulama logosu geri yüklendi."); } catch (error) { toast.error(error instanceof Error ? error.message : "Logo sıfırlanamadı."); } }}>Varsayılana dön</Button>}
  </section>;
}

function AdminControlCenter() {
  const users = useQuery({ queryKey: ["admin-user-plan-access", ""], queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_list_user_plan_access", { _search: "" });
    if (error) throw error;
    return data ?? [];
  }, staleTime: 60_000 });
  const campaigns = useQuery({ queryKey: ["plan-campaigns"], queryFn: async () => {
    const { data, error } = await supabase.rpc("list_plan_campaigns");
    if (error) throw error;
    return data ?? [];
  }, staleTime: 60_000 });
  const pricing = useQuery({ queryKey: ["plan-catalog"], queryFn: async () => {
    const { data, error } = await supabase.rpc("get_plan_catalog");
    if (error) throw error;
    return data ?? [];
  }, staleTime: 60_000 });
  const activeCampaigns = (campaigns.data ?? []).filter((campaign) => campaign.enabled && Date.parse(campaign.starts_at) <= Date.now() && Date.parse(campaign.ends_at) > Date.now()).length;
  const scheduledCampaigns = (campaigns.data ?? []).filter((campaign) => campaign.enabled && Date.parse(campaign.starts_at) > Date.now()).length;
  const plans = pricing.data ?? [];
  const metrics = [
    { label: "Son 100 hesap", value: users.data ? String(users.data.length) : "—", detail: users.data ? `${users.data.filter((user) => user.email_confirmed).length} e-posta doğrulanmış` : "Hesap özeti yükleniyor", icon: UserRoundCog, href: "#admin-users" },
    { label: "Premium erişimi", value: users.data ? String(users.data.filter((user) => user.has_premium).length) : "—", detail: "Son 100 hesap içinde aktif", icon: Gift, href: "#admin-premium" },
    { label: "Kampanyalar", value: campaigns.data ? String(activeCampaigns) : "—", detail: `${scheduledCampaigns} planlandı`, icon: BadgePercent, href: "#admin-campaigns" },
    { label: "Plan fiyatı", value: plans.length ? `${plans.find((plan) => plan.plan_code === "premium_monthly")?.amount ?? "—"} ₺ / ay` : "—", detail: `Yıllık ${plans.find((plan) => plan.plan_code === "premium_annual")?.amount ?? "—"} ₺`, icon: CircleDollarSign, href: "#admin-campaigns" },
  ];
  const refresh = async () => { await Promise.all([users.refetch(), campaigns.refetch(), pricing.refetch()]); };
  const loading = users.isFetching || campaigns.isFetching || pricing.isFetching;
  const failed = users.error || campaigns.error || pricing.error;
  return <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5" aria-labelledby="admin-control-center-title">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="rounded-xl bg-primary/10 p-2.5 text-primary"><ShieldCheck className="size-5"/></span><div><p className="text-xs font-semibold uppercase tracking-wide text-primary">Yönetim</p><h2 id="admin-control-center-title" className="text-lg font-semibold">Yönetim merkezi</h2><p className="mt-1 text-sm text-muted-foreground">Hesap erişimi, Premium ve kampanyalar için tek noktadan genel bakış.</p></div></div><Button type="button" size="sm" variant="outline" onClick={() => void refresh()} disabled={loading}><RefreshCw className={`mr-2 size-4 ${loading ? "animate-spin" : ""}`}/>Özeti yenile</Button></div>
    {failed && <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-muted-foreground">Bazı yönetim verileri alınamadı. Veritabanı güncellemelerini ve yönetici oturumunu kontrol edip özeti yenileyin.</p>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{metrics.map(({ label, value, detail, icon: Icon, href }) => <a key={label} href={href} className="group rounded-xl border bg-background/50 p-3 transition-colors hover:border-primary/40 hover:bg-primary/[.035]"><div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{label}</span><Icon className="size-4 text-primary"/></div><p className="mt-2 truncate text-xl font-bold tabular-nums">{value}</p><div className="mt-1 flex items-center justify-between gap-2"><span className="truncate text-[11px] text-muted-foreground">{detail}</span><ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"/></div></a>)}</div>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"><a href="#admin-users" className="flex min-h-11 items-center justify-between rounded-xl bg-muted/50 px-3 text-sm font-medium hover:bg-muted">Yetkili hesapları yönet <ArrowUpRight className="size-4 text-muted-foreground"/></a><a href="#admin-premium" className="flex min-h-11 items-center justify-between rounded-xl bg-muted/50 px-3 text-sm font-medium hover:bg-muted">Kullanıcıya Premium ver <ArrowUpRight className="size-4 text-muted-foreground"/></a><a href="#admin-free-features" className="flex min-h-11 items-center justify-between rounded-xl bg-muted/50 px-3 text-sm font-medium hover:bg-muted">Ücretsiz plan özellikleri <ArrowUpRight className="size-4 text-muted-foreground"/></a><a href="#admin-campaigns" className="flex min-h-11 items-center justify-between rounded-xl bg-muted/50 px-3 text-sm font-medium hover:bg-muted">Plan ve kampanyalar <ArrowUpRight className="size-4 text-muted-foreground"/></a></div>
    <p className="text-[11px] leading-relaxed text-muted-foreground">Hesap sayısı bu özette yalnızca en son 100 kayıtla sınırlıdır. Google Play abonelikleri satın alım token’ı sunucuda doğrulanınca etkinleşir.</p>
  </section>;
}

const AUTHORIZED_MODULES = [
  ["panel", "Panel"], ["isler", "İşler"], ["cari", "Cari"], ["yevmiye", "Yevmiye"],
  ["ekipman", "Ekipman"], ["doviz", "Döviz"], ["banka", "Kasa & Para Akışı"], ["borc", "Borç ve taksitler"],
  ["giderler", "Giderler"], ["randevu", "Randevular"], ["rapor", "Raporlar"], ["hesaplayici", "Maliyet"],
  ["alim", "Alım ve stok"], ["puantaj", "Puantaj"], ["hava", "Hava"],
  ["ayarlar", "Ayarlar"], ["premium", "Premium"],
] as const;

function AuthorizedAccounts() {
  const qc = useQueryClient();
  const me = useMe();
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const list = useQuery({ queryKey: ["authorized-emails"], queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_list_authorized_module_access");
    if (error) throw error;
    return data ?? [];
  }});
  const change = useMutation({ mutationFn: async ({ email: target, enabled }: { email: string; enabled: boolean }) => {
    const { error } = await supabase.rpc("set_authorized_email", { _email: target, _enabled: enabled });
    if (error) throw error;
  }, onSuccess: async () => { setEmail(""); toast.success("Yetkili hesap listesi güncellendi."); await qc.invalidateQueries({ queryKey: ["authorized-emails"] }); }, onError: (error: Error) => toast.error(error.message) });
  const resync = useMutation({ mutationFn: async (target: string) => {
    const { error } = await supabase.rpc("set_authorized_email", { _email: target, _enabled: true });
    if (error) throw error;
  }, onSuccess: async (_, target) => { toast.success(`${target} erişimi yenilendi. Kullanıcıdan sayfayı yenilemesini isteyin.`); await qc.invalidateQueries({ queryKey: ["authorized-emails"] }); }, onError: (error: Error) => toast.error(error.message) });
  const setAdmin = useMutation({ mutationFn: async ({ email: target, enabled }: { email: string; enabled: boolean }) => {
    const { error } = await supabase.rpc("admin_set_email_admin", { _email: target, _is_admin: enabled });
    if (error) throw error;
  }, onSuccess: async (_, variables) => { toast.success(variables.enabled ? "Yönetici yetkisi verildi." : "Yönetici yetkisi kaldırıldı."); await qc.invalidateQueries({ queryKey: ["authorized-emails"] }); }, onError: (error: Error) => toast.error(error.message) });
  const setModule = useMutation({ mutationFn: async ({ email: target, module, enabled }: { email: string; module: string; enabled: boolean }) => {
    const { error } = await supabase.rpc("admin_set_authorized_module_access", { _email: target, _module: module, _enabled: enabled });
    if (error) throw error;
  }, onSuccess: async (_, variables) => { toast.success(`${AUTHORIZED_MODULES.find(([key]) => key === variables.module)?.[1] ?? "Bölüm"} izni güncellendi.`); await qc.invalidateQueries({ queryKey: ["authorized-emails"] }); }, onError: (error: Error) => toast.error(error.message) });
  const remove = useMutation({ mutationFn: async (target: string) => {
    const { error } = await supabase.rpc("admin_delete_authorized_email", { _email: target });
    if (error) throw error;
  }, onSuccess: async (_, target) => { toast.success(`${target} yetki listesinden silindi.`); await qc.invalidateQueries({ queryKey: ["authorized-emails"] }); }, onError: (error: Error) => toast.error(error.message) });
  return (
    <section id="admin-users" className="scroll-mt-24 space-y-3 rounded-2xl border border-primary/20 bg-primary/[.035] p-4">
      <div className="flex items-start justify-between gap-2"><div><h2 className="font-semibold">{t("Yönetici · yetkili hesaplar")}</h2><p className="mt-1 text-xs text-muted-foreground">“Yetkili ekle” çalışma alanı erişimi verir. Tam yönetici yetkisi için e-postayı ekledikten sonra “Yönetici yap”a basın. Bu yetki kayıt öncesi de atanabilir; hesap e-postasını doğruladığında etkinleşir.</p></div><Button type="button" size="sm" variant="outline" onClick={() => void list.refetch()} disabled={list.isFetching}><RefreshCw className={`size-4 ${list.isFetching ? "animate-spin" : ""}`}/><span className="sr-only">Yetki listesini yenile</span></Button></div>
      {list.error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">Yönetici listesi yüklenemedi. Oturum e-postasını ve yönetici yetki migration’larını kontrol edin.</p>}
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (email.trim()) change.mutate({ email: email.trim(), enabled: true }); }}><Input type="email" autoComplete="off" required maxLength={254} placeholder="kullanici@example.com" value={email} onChange={(event) => setEmail(event.target.value)} /><Button disabled={change.isPending}>Yetkili ekle</Button></form>
      <div className="space-y-2">{list.data?.map((item) => <article key={item.email} className="space-y-2 rounded-xl border bg-background p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{item.email}</p><p className="mt-1 text-xs text-muted-foreground">{t(item.is_admin ? "Yönetici · tüm bölümlere erişir" : item.enabled ? "Yetkili hesap" : "Erişim kapalı")} · {t(!item.registered ? "Hesap açılmamış" : item.email_confirmed ? "E-posta doğrulandı" : "E-posta doğrulaması bekleniyor")}</p></div><div className="flex flex-wrap items-center gap-2"><Button variant="outline" size="sm" disabled={resync.isPending || !item.enabled} onClick={() => { if (window.confirm(`${item.email} hesabının yetkisi tekrar eşitlensin mi?`)) resync.mutate(item.email); }}>{t("Yetkiyi yenile")}</Button><Button variant={item.is_admin ? "secondary" : "outline"} size="sm" disabled={setAdmin.isPending || (!item.enabled && !item.is_admin) || item.email.toLowerCase() === me.data?.email.toLowerCase()} onClick={() => { const enabled = !item.is_admin; if (window.confirm(enabled ? item.email + " adresine yönetici yetkisi verilsin mi?" : item.email + " adresinin yönetici yetkisi kaldırılsın mı?")) setAdmin.mutate({ email: item.email, enabled }); }}>{t(item.is_admin ? "Yöneticiyi kaldır" : "Yönetici yap")}</Button><Button variant="outline" size="sm" disabled={change.isPending || item.email.toLowerCase() === me.data?.email.toLowerCase()} onClick={() => { const enabled = !item.enabled; if (window.confirm(`${item.email} hesabının erişimi ${enabled ? "açılsın" : "kapatılsın"} mı?`)) change.mutate({ email: item.email, enabled }); }}>{t(item.enabled ? "Erişimi kapat" : "Erişimi aç")}</Button><Button variant="destructive" size="sm" disabled={remove.isPending || item.email.toLowerCase() === me.data?.email.toLowerCase()} onClick={() => { if (window.confirm(`${item.email} yetki listesinden silinsin mi? Hesap ve hesap verileri silinmez; yalnızca yetki kaydı kaldırılır.`)) remove.mutate(item.email); }}>{t("Yetki kaydını sil")}</Button></div></div>{!item.is_admin && item.enabled && <details className="rounded-lg border bg-card/50 p-3"><summary className="min-h-8 cursor-pointer font-medium">{t("Bölüm izinlerini düzenle")}</summary><p className="mt-1 text-xs text-muted-foreground">{t("Kapalı bölümler menüde görünmez. Doğrudan bağlantıdan açılırsa “Lütfen yetkili ile iletişime geçin” uyarısı gösterilir.")}</p><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{AUTHORIZED_MODULES.map(([module, label]) => <label key={module} className="flex min-h-10 items-center gap-2 rounded-lg border bg-background px-2.5 text-xs"><input type="checkbox" checked={(item.module_access as Record<string, unknown> | null)?.[module] !== false} disabled={setModule.isPending} onChange={(event) => { const enabled = event.target.checked; if (!enabled && !window.confirm(`${item.email} için ${label} izni kapatılsın mı?`)) return; setModule.mutate({ email: item.email, module, enabled }); }}/><span>{t(label)}</span></label>)}</div></details>}</article>)}</div>
    </section>
  );
}

type AdminPlanUser = {
  user_id: string; email: string; display_name: string | null; username: string | null;
  email_confirmed: boolean; is_admin: boolean; is_authorized: boolean; has_premium: boolean;
  access_source: string; premium_expires_at: string | null; grant_reason: string | null; grant_status: string | null;
};
function AdminPremiumManager() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [days, setDays] = useState("30");
  const [planCode, setPlanCode] = useState("premium_annual");
  const [reason, setReason] = useState("Yönetici tarafından ücretsiz Premium erişimi verildi.");
  const users = useQuery({ queryKey: ["admin-user-plan-access", search], queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_list_user_plan_access", { _search: search.trim() });
    if (error) throw error;
    return data as AdminPlanUser[];
  }});
  const events = useQuery({ queryKey: ["admin-plan-grant-events"], queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_list_plan_grant_events", { _limit: 20 });
    if (error) throw error;
    return data ?? [];
  }});
  const change = useMutation({ mutationFn: async ({ user, action, reasonOverride }: { user: AdminPlanUser; action: "grant" | "extend" | "revoke"; reasonOverride?: string }) => {
    const operationReason = (reasonOverride ?? reason).trim();
    if (operationReason.length < 5) throw new Error("İşlem gerekçesi en az 5 karakter olmalı.");
    const { error } = await supabase.rpc("admin_set_user_premium", {
      _user_id: user.user_id, _action: action, _plan_code: planCode,
      _days: action === "revoke" ? 30 : Number(days), _reason: operationReason,
    });
    if (error) throw error;
  }, onSuccess: async (_data, variables) => {
    toast.success(variables.action === "revoke" ? "Ücretsiz yönetici Premium erişimi kaldırıldı. Satın alınmış planlar etkilenmedi." : variables.action === "extend" ? "Ücretsiz Premium süresi uzatıldı." : "Kullanıcıya ücretsiz Premium erişimi verildi.");
    await Promise.all([qc.invalidateQueries({ queryKey: ["admin-user-plan-access"] }), qc.invalidateQueries({ queryKey: ["admin-plan-grant-events"] }), qc.invalidateQueries({ queryKey: ["me"] })]);
  }, onError: (error: Error) => toast.error(error.message || "Plan erişimi güncellenemedi.") });
  const grant = (user: AdminPlanUser) => change.mutate({ user, action: user.grant_status === "active" ? "extend" : "grant" });
  const revoke = (user: AdminPlanUser) => {
    if (!confirm(`${user.email} hesabının yönetici tarafından verilen ücretsiz Premium erişimi kaldırılsın mı? Satın alınmış Premium etkilenmez.`)) return;
    const reasonOverride = window.prompt("Ücretsiz Premium erişimini kaldırma nedeni:", "Yönetici erişimi sonlandırdı.");
    if (!reasonOverride?.trim()) return;
    change.mutate({ user, action: "revoke", reasonOverride });
  };
  const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString(getAppLocale(), { dateStyle: "long" }) : "Süresiz";
  return <section id="admin-premium" className="scroll-mt-24 space-y-4 rounded-2xl border border-emerald-500/20 bg-card p-4">
    <div className="flex items-start gap-3"><span className="rounded-xl bg-emerald-500/10 p-2 text-emerald-500"><Gift className="size-5"/></span><div><h2 className="font-semibold">Kullanıcı planları · ücretsiz Premium tanımla</h2><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Kayıtlı kullanıcıyı e-posta veya adla bul; gerekçe girip süreli ya da süresiz Premium ver, süresini uzat veya yalnızca yönetici hediyesini kaldır. Satın alınmış plan kaydı bu işlemle silinmez.</p></div></div>
    <div className="grid gap-2 rounded-xl border bg-background/50 p-3 sm:grid-cols-3"><div className="relative sm:col-span-3"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input aria-label="Kullanıcı ara" className="pl-9" maxLength={120} placeholder="E-posta, görünen ad veya kullanıcı adı" value={search} onChange={(event) => setSearch(event.target.value)}/></div><div className="space-y-1"><Label htmlFor="admin-grant-plan">Plan etiketi</Label><select id="admin-grant-plan" className="h-10 w-full rounded-xl border bg-background px-3 text-sm" value={planCode} onChange={(event) => setPlanCode(event.target.value)}><option value="premium_monthly">Premium · Aylık</option><option value="premium_annual">Premium · Yıllık</option></select></div><div className="space-y-1"><Label htmlFor="admin-grant-days">Erişim süresi</Label><select id="admin-grant-days" className="h-10 w-full rounded-xl border bg-background px-3 text-sm" value={days} onChange={(event) => setDays(event.target.value)}><option value="30">30 gün</option><option value="90">90 gün</option><option value="365">1 yıl</option><option value="0">Süresiz</option></select></div><div className="space-y-1 sm:col-span-1"><Label htmlFor="admin-grant-reason">İşlem gerekçesi · denetim kaydı</Label><Input id="admin-grant-reason" maxLength={500} minLength={5} value={reason} onChange={(event) => setReason(event.target.value)} /></div></div>
    {users.isLoading ? <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">Kullanıcılar yükleniyor…</p> : users.error ? <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">Kullanıcı planları alınamadı. Veritabanında 0030 yönetici Premium migration’ının uygulanmış olduğunu doğrula.</p> : !users.data?.length ? <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">Eşleşen hesap bulunamadı. E-posta doğrulanmış ve kayıtlı olmalı.</p> : <div className="max-h-[34rem] space-y-2 overflow-y-auto">{users.data.map((user) => <article key={user.user_id} className="space-y-3 rounded-xl border bg-background/50 p-3"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="break-all text-sm font-semibold">{user.email}</p><p className="text-xs text-muted-foreground">{user.display_name || user.username || "Ad eklenmemiş"} · {user.email_confirmed ? "E-posta doğrulanmış" : "E-posta doğrulanmamış"}{user.is_admin ? " · Yönetici" : ""}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${user.has_premium ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-secondary text-muted-foreground"}`}>{user.access_source}</span></div><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{user.has_premium ? `Erişim sonu: ${dateLabel(user.premium_expires_at)}` : "Premium erişimi yok"}{user.grant_reason ? ` · Gerekçe: ${user.grant_reason}` : ""}</p><div className="flex gap-2"><Button size="sm" variant={user.grant_status === "active" ? "outline" : "default"} disabled={change.isPending || !user.email_confirmed || user.is_admin || (user.grant_status === "active" && user.premium_expires_at === null)} onClick={() => grant(user)}><Gift className="size-4"/>{user.grant_status === "active" && user.premium_expires_at === null ? "Süresiz Premium aktif" : user.grant_status === "active" ? "Hediyeyi uzat" : "Ücretsiz Premium ver"}</Button>{user.grant_status === "active" && <Button size="sm" variant="destructive" disabled={change.isPending} onClick={() => revoke(user)}>Hediyeyi kaldır</Button>}</div></div>{user.is_admin && <p className="text-[11px] text-muted-foreground">Yönetici hesabı zaten tam erişime sahip; ayrı hediye uygulanmaz.</p>}{!user.email_confirmed && <p className="text-[11px] text-amber-700 dark:text-amber-300">E-posta doğrulanmadan yetki tanımlanamaz.</p>}</article>)}</div>}
    <details className="rounded-xl border bg-background/40 p-3"><summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold"><UsersRound className="size-4"/>Son plan erişim işlemleri</summary>{events.error ? <p className="mt-2 text-xs text-destructive">Denetim kayıtları yüklenemedi.</p> : <div className="mt-3 space-y-2">{(events.data ?? []).map((event, index) => <div key={`${event.created_at}-${index}`} className="flex flex-wrap justify-between gap-2 rounded-lg bg-background p-2 text-xs"><span className="break-all">{event.email} · {event.action === "revoke" ? "erişim kaldırıldı" : event.action === "extend" ? "erişim uzatıldı" : "erişim verildi"}<span className="block text-muted-foreground">{event.reason} · yönetici: {event.actor_email}</span></span><span className="shrink-0 text-muted-foreground">{event.days === 0 ? "Süresiz" : event.days == null ? "—" : `${event.days} gün`} · {new Date(event.created_at).toLocaleString(getAppLocale())}</span></div>)}{!events.data?.length && <p className="text-xs text-muted-foreground">Henüz hediye Premium işlemi yapılmadı.</p>}</div>}</details>
  </section>;
}

const freeFeatureLabels: Record<string, { label: string; description: string; group: string }> = {
  panel: { label: "Ana panel", description: "Özetler ve günlük görünüm", group: "Temel kullanım" },
  isler: { label: "İşler", description: "İş oluşturma ve iş akışı", group: "Temel kullanım" },
  cari: { label: "Cari hesaplar", description: "Müşteri kartları ve tahsilat kayıtları", group: "Temel kullanım" },
  yevmiye: { label: "Yevmiye", description: "Çalışma, hak ediş ve ödeme takibi", group: "Temel kullanım" },
  giderler: { label: "Giderler", description: "Gider kaydı ve listesi", group: "Temel kullanım" },
  ayarlar: { label: "Ayarlar", description: "İşletme ve uygulama ayarları", group: "Temel kullanım" },
  banka: { label: "Kasa & Para Akışı", description: "Uygulama içindeki para hareketleri", group: "Finans araçları" },
  taksitler: { label: "Taksit ve kart planları", description: "Borç, taksit ve kredi kartı planları", group: "Finans araçları" },
  taksit_kart_ekleme: { label: "Taksitler · kredi kartı ekleme", description: "Kredi kartı kaydı oluşturma", group: "Taksitler · ayrıntılı yetkiler" },
  taksit_plan_ekleme: { label: "Taksitler · alışveriş planı", description: "Kart alışverişi ve taksit planı oluşturma", group: "Taksitler · ayrıntılı yetkiler" },
  taksit_odeme_kaydi: { label: "Taksitler · ödeme kaydı", description: "Kart taksit ödemesi işleme ve geçmişe ekleme", group: "Taksitler · ayrıntılı yetkiler" },
  randevu: { label: "Randevular", description: "Takvim ve müşteri randevuları", group: "Saha araçları" },
  ekipman: { label: "Ekipman", description: "Ekipman, bakım ve çalışma saati", group: "Saha araçları" },
  stok: { label: "Stok", description: "Malzeme ve stok hareketleri", group: "Saha araçları" },
  puantaj: { label: "Puantaj", description: "Vardiya ve giriş çıkış kayıtları", group: "Saha araçları" },
  alim: { label: "Alımlar", description: "Satın alma ve tedarik kayıtları", group: "Saha araçları" },
  doviz: { label: "Döviz", description: "Kur görüntüleme ve hesaplama", group: "Raporlama ve yardımcılar" },
  rapor: { label: "Raporlar", description: "Dönem ve iş raporları", group: "Raporlama ve yardımcılar" },
  hava: { label: "Hava durumu", description: "Saha planlaması için hava bilgisi", group: "Raporlama ve yardımcılar" },
  hesaplayici: { label: "Hesaplayıcı", description: "Saha ve ücret hesaplamaları", group: "Raporlama ve yardımcılar" },
  gider_yakit: { label: "Gider · yakıt kategorisi", description: "Ücretsiz kullanıcı yakıt giderlerini ayrı sınıflandırabilsin", group: "Giderler · ayrıntılı yetkiler" },
  gider_yemek: { label: "Gider · yemek kategorisi", description: "Yemek gideri olduğunu belirtme ve analiz etme", group: "Giderler · ayrıntılı yetkiler" },
  gider_hirdavat: { label: "Gider · hırdavat kategorisi", description: "Hırdavat giderlerini ayrı sınıflandırma", group: "Giderler · ayrıntılı yetkiler" },
  gider_vergi: { label: "Gider · vergi kategorisi", description: "Vergi ve kamu giderlerini ayrı sınıflandırma", group: "Giderler · ayrıntılı yetkiler" },
  gider_fis: { label: "Gider · fiş fotoğrafı ve yüksek tutar kuralı", description: "Fiş ekleme ve 500 ₺ üzeri giderlerde fişi zorunlu tutma", group: "Giderler · ayrıntılı yetkiler" },
  gider_is_baglantisi: { label: "Gider · işe bağlama", description: "Gideri işe bağlayıp iş kârlılığına katma", group: "Giderler · ayrıntılı yetkiler" },
  gider_butce: { label: "Gider · aylık / yıllık limitler", description: "Kategori bütçeleri, yıllık plan ve %80 / limit aşıldı uyarıları", group: "Giderler · ayrıntılı yetkiler" },
  cari_kredi_kontrolu: { label: "Cari · kredi ve vade kontrolü", description: "Müşteri kredi limiti, ödeme vadesi, gecikme takibi ve cari bloke", group: "Cari · ayrıntılı yetkiler" },
  panel_finans_grafik: { label: "Panel · ayrıntılı finans grafikleri", description: "6 aylık alacak, tahsilat, gider, yevmiye, avans ve kategori dağılımı grafikleri", group: "Panel · ayrıntılı yetkiler" },
  isler_kar_marji: { label: "İşler · maliyet ve kâr marjı", description: "İşe bağlı gider/yevmiye maliyeti ve düşük marj uyarısı", group: "İşler · ayrıntılı yetkiler" },
  randevu_rota: { label: "Randevu · rota sıralama", description: "Günlük randevuları müşteri koordinatlarına göre yakınlıkla sıralama", group: "Randevu · ayrıntılı yetkiler" },
  puantaj_csv: { label: "Puantaj · CSV dışa aktarma", description: "Seçili puantaj kayıtlarını cihazda CSV dosyasına aktarma", group: "Puantaj · ayrıntılı yetkiler" },
  hesaplayici_gecmis: { label: "Hesaplayıcı · geçmiş ve şablon", description: "Hesapları cihazda saklama, geçmişi yönetme ve iş şablonuna kaydetme", group: "Hesaplayıcı · ayrıntılı yetkiler" },
};
type FreeFeatureSetting = { feature_key: string; enabled: boolean; updated_at: string; updated_by_email: string | null };
function AdminFreeFeatureManager() {
  const qc = useQueryClient();
  const features = useQuery({ queryKey: ["admin-free-feature-matrix"], queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_list_free_features");
    if (error) throw error;
    return data as FreeFeatureSetting[];
  }});
  const change = useMutation({ mutationFn: async ({ feature, enabled }: { feature: string; enabled: boolean }) => {
    const { error } = await supabase.rpc("admin_set_free_feature", { _feature: feature, _enabled: enabled });
    if (error) throw error;
  }, onSuccess: async () => {
    toast.success("Ücretsiz plan özellikleri güncellendi.");
    await Promise.all([qc.invalidateQueries({ queryKey: ["admin-free-feature-matrix"] }), qc.invalidateQueries({ queryKey: ["me"] })]);
  }, onError: (error: Error) => toast.error(error.message || "Özellik ayarı kaydedilemedi.") });
  const groups = [...new Set(Object.values(freeFeatureLabels).map((item) => item.group))];
  return <section id="admin-free-features" className="scroll-mt-24 space-y-4 rounded-2xl border border-sky-500/20 bg-card p-4">
    <div className="flex items-start gap-3"><span className="rounded-xl bg-sky-500/10 p-2 text-sky-600"><SlidersHorizontal className="size-5"/></span><div><h2 className="font-semibold">Ücretsiz plan · modül ve alt özellik erişimi</h2><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Modül erişimini ve alt başlıkları ayrı ayrı belirle. Örneğin gider kaydı ücretsiz kalırken yemek sınıflandırması, fiş, işe bağlama ve limitleri Premium’da tutabilirsin. Bu seçimler bütün ücretsiz hesaplara uygulanır; Premium/yönetici hesapları etkilenmez ve kayıtları silmez.</p></div></div>
    {features.isLoading ? <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">Özellik ayarları yükleniyor…</p> : features.error ? <div role="alert" className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><p>Özellik matrisi alınamadı. uygulama’inde `0034_free_feature_subcontrols.sql` migration’ının uygulandığını doğrulayın, ardından yenileyin.</p><Button type="button" size="sm" variant="outline" disabled={features.isFetching} onClick={() => void features.refetch()}>Yeniden dene</Button></div> : <>
      <div className="grid gap-4 lg:grid-cols-2">{groups.map((group) => <div key={group} className="space-y-2"><h3 className="text-sm font-semibold">{group}</h3>{Object.entries(freeFeatureLabels).filter(([, item]) => item.group === group).map(([key, item]) => {
        const setting = features.data?.find((feature) => feature.feature_key === key);
        const locked = change.isPending || !setting;
        return <label key={key} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border bg-background/50 p-3"><span className="min-w-0"><span className="block text-sm font-medium">{item.label}</span><span className="block text-xs text-muted-foreground">{item.description}</span></span><input aria-label={`${item.label} ücretsiz planda kullanılabilsin`} type="checkbox" className="size-5 shrink-0 accent-primary" checked={setting?.enabled ?? false} disabled={locked} onChange={(event) => change.mutate({ feature: key, enabled: event.target.checked })}/></label>;
      })}</div>)}</div>
      {(() => { const latest = features.data?.filter((item) => item.updated_at).sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]; return <p className="text-[11px] text-muted-foreground">Değişiklik, özelliği kullanan ücretsiz hesapların erişimini anında etkiler.{latest && <> Son ayar kaydı: {new Date(latest.updated_at).toLocaleString(getAppLocale())}{latest.updated_by_email ? ` · ${latest.updated_by_email}` : " · ilk kurulum"}.</>}</p>; })()}
    </>}
  </section>;
}

function localDateTime(value: Date) {
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

type AdminUsageSummary = {
  day: { users: number; sessions: number; views: number };
  month: { users: number; sessions: number; views: number };
  all_time: { users: number; sessions: number; views: number };
  modules: { module: string; views: number }[];
  users: { id: string; email: string; last_seen: string; sessions: number; views: number }[];
};
const usageModuleNames: Record<string, string> = { app: "Uygulama oturumu", panel: "Ana sayfa", isler: "İşler", cari: "Cari", yevmiye: "Yevmiye", ekipman: "Ekipman", doviz: "Döviz", banka: "Kasa & Para Akışı", randevu: "Randevu", rapor: "Raporlar", ayarlar: "Ayarlar", premium: "Planlar", giderler: "Giderler", alim: "Alımlar", borc: "Borçlar", puantaj: "Puantaj", hava: "Hava", hesaplayici: "Hesaplayıcı", other: "Diğer" };
function AdminUsageDashboard() {
  const usage = useQuery({ queryKey: ["admin-usage-summary"], queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_usage_summary");
    if (error) throw error;
    return data as unknown as AdminUsageSummary;
  }, staleTime: 60_000 });
  const periods = [{ label: "Bugün", values: usage.data?.day }, { label: "Bu ay", values: usage.data?.month }, { label: "Tüm zamanlar", values: usage.data?.all_time }];
  return <section id="admin-usage" className="scroll-mt-24 space-y-4 rounded-2xl border bg-card p-4">
    <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-2"><Activity className="size-5 text-primary"/><div><h2 className="font-semibold">Uygulama kullanımı</h2><p className="text-xs text-muted-foreground">Gizliliği koruyan, bölüm düzeyinde ziyaret ve oturum özeti</p></div></div><Button variant="outline" size="sm" onClick={() => void usage.refetch()} disabled={usage.isFetching}><RefreshCw className={`mr-2 size-4 ${usage.isFetching ? "animate-spin" : ""}`}/>Yenile</Button></div>
    {usage.error ? <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">Kullanım raporu alınamadı. Veritabanı güncellemesi henüz tamamlanmamış olabilir.</p> : <>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{periods.map(({ label, values }) => <article key={label} className="rounded-xl border bg-background/40 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold">{values?.users ?? 0} <span className="text-xs font-normal text-muted-foreground">kişi</span></p><p className="text-xs text-muted-foreground">{values?.sessions ?? 0} oturum · {values?.views ?? 0} sayfa ziyareti</p></article>)}</div>
      <div className="grid gap-4 md:grid-cols-2"><div><h3 className="mb-2 text-sm font-semibold">En çok ziyaret edilen bölümler</h3><div className="space-y-1">{(usage.data?.modules ?? []).slice(0, 8).map((item) => <div key={item.module} className="flex justify-between rounded-lg bg-background/40 px-3 py-2 text-sm"><span>{usageModuleNames[item.module] ?? item.module}</span><span className="num text-muted-foreground">{item.views}</span></div>)}{!usage.data?.modules?.length && <p className="text-xs text-muted-foreground">Henüz ziyaret kaydı yok.</p>}</div></div>
        <div><h3 className="mb-2 text-sm font-semibold">Son aktif hesaplar</h3><div className="max-h-64 space-y-1 overflow-auto">{(usage.data?.users ?? []).map((user) => <div key={user.id} className="rounded-lg bg-background/40 px-3 py-2"><div className="truncate text-sm">{user.email}</div><div className="flex justify-between gap-2 text-[11px] text-muted-foreground"><span>{user.sessions} oturum · {user.views} ziyaret</span><time>{new Date(user.last_seen).toLocaleString(getAppLocale(), { dateStyle: "short", timeStyle: "short" })}</time></div></div>)}{!usage.data?.users?.length && <p className="text-xs text-muted-foreground">Henüz kullanım kaydı yok.</p>}</div></div></div>
      <p className="text-[11px] leading-relaxed text-muted-foreground">Yalnızca oturum, bölüm ziyareti ve zaman bilgisi kaydedilir. Kasa hareketleri, e-posta içeriği, formlara yazılanlar ve işlem ayrıntıları izlenmez. Rapor yalnızca yönetici hesabına açıktır.</p>
    </>}
  </section>;
}

function PlanCampaignAdmin() {
  const qc = useQueryClient();
  const pricing = useQuery({ queryKey: ["plan-catalog"], queryFn: async () => {
    const { data, error } = await supabase.rpc("get_plan_catalog");
    if (error) throw error;
    return data ?? [];
  }});
  const campaigns = useQuery({ queryKey: ["plan-campaigns"], queryFn: async () => {
    const { data, error } = await supabase.rpc("list_plan_campaigns");
    if (error) throw error;
    return data ?? [];
  }});
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [campaignFilter, setCampaignFilter] = useState("all");
  const [campaignSearch, setCampaignSearch] = useState("");
  const [campaignSort, setCampaignSort] = useState("ending");
  const [form, setForm] = useState(() => ({ id: null as string | null, title: "", description: "", discount: "10", appliesTo: "all", startsAt: localDateTime(new Date()), endsAt: localDateTime(new Date(Date.now() + 7 * 86400_000)), enabled: false }));
  useEffect(() => {
    if (pricing.data) setPrices(Object.fromEntries(pricing.data.filter((plan) => plan.plan_code !== "free").map((plan) => [plan.plan_code, String(plan.amount)])));
  }, [pricing.data]);
  const savePrice = useMutation({ mutationFn: async (planCode: string) => {
    if (!validPlanPrice(prices[planCode] ?? "")) throw new Error("Geçersiz plan fiyatı.");
    const { error } = await supabase.rpc("set_plan_price", { _plan_code: planCode, _amount: Number(prices[planCode]) });
    if (error) throw error;
  }, onSuccess: async () => { toast.success("Plan fiyatı güncellendi."); await qc.invalidateQueries({ queryKey: ["plan-catalog"] }); }, onError: () => toast.error("Fiyat güncellenemedi.") });
  const saveCampaign = useMutation({ mutationFn: async () => {
    const { error } = await supabase.rpc("save_plan_campaign", { _id: form.id, _title: form.title, _description: form.description, _discount_percent: Number(form.discount), _applies_to: form.appliesTo, _starts_at: new Date(form.startsAt).toISOString(), _ends_at: new Date(form.endsAt).toISOString(), _enabled: form.enabled });
    if (error) throw error;
  }, onSuccess: async () => { toast.success("Kampanya kaydedildi."); setForm((current) => ({ ...current, id: null, title: "", description: "", enabled: false })); await qc.invalidateQueries({ queryKey: ["plan-campaigns"] }); }, onError: () => toast.error("Kampanya kaydedilemedi. Tarihleri ve alanları kontrol edin.") });
  const updateCampaign = useMutation({ mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
    const current = campaigns.data?.find((campaign) => campaign.id === id);
    if (!current) throw new Error("Kampanya bulunamadı.");
    const { error } = await supabase.rpc("save_plan_campaign", { _id: id, _title: current.title, _description: current.description, _discount_percent: current.discount_percent, _applies_to: current.applies_to, _starts_at: current.starts_at, _ends_at: current.ends_at, _enabled: enabled });
    if (error) throw error;
  }, onSuccess: async (_data, variables) => { toast.success(variables.enabled ? "Kampanya etkinleştirildi." : "Kampanya durduruldu."); await qc.invalidateQueries({ queryKey: ["plan-campaigns"] }); }, onError: () => toast.error("Kampanya güncellenemedi.") });
  const removeCampaign = useMutation({ mutationFn: async (id: string) => {
    const { error } = await supabase.rpc("delete_plan_campaign", { _id: id });
    if (error) throw error;
  }, onSuccess: async () => { toast.success("Kampanya silindi."); await qc.invalidateQueries({ queryKey: ["plan-campaigns"] }); }, onError: () => toast.error("Kampanya silinemedi.") });
  const campaignStatus = (campaign: NonNullable<typeof campaigns.data>[number]) => {
    if (!campaign.enabled) return "paused";
    if (Date.parse(campaign.starts_at) > Date.now()) return "scheduled";
    if (Date.parse(campaign.ends_at) <= Date.now()) return "expired";
    return "active";
  };
  const campaignStatusLabel: Record<string, string> = { active: "Yayında", scheduled: "Planlandı", expired: "Süresi doldu", paused: "Durduruldu" };
  const campaignCounts = { active: 0, scheduled: 0, paused: 0, expired: 0 };
  for (const campaign of campaigns.data ?? []) campaignCounts[campaignStatus(campaign) as keyof typeof campaignCounts] += 1;
  const searchText = campaignSearch.trim().toLocaleLowerCase("tr-TR");
  const filteredCampaigns = (campaigns.data ?? []).filter((campaign) =>
    (campaignFilter === "all" || campaignStatus(campaign) === campaignFilter)
      && (!searchText || `${campaign.title} ${campaign.description}`.toLocaleLowerCase("tr-TR").includes(searchText)),
  ).sort((a, b) => campaignSort === "discount" ? b.discount_percent - a.discount_percent : campaignSort === "newest" ? Date.parse(b.starts_at) - Date.parse(a.starts_at) : Date.parse(a.ends_at) - Date.parse(b.ends_at));
  const upcomingCampaign = (campaigns.data ?? []).filter((campaign) => campaignStatus(campaign) === "active" || campaignStatus(campaign) === "scheduled").sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0];
  const previewPlans = (pricing.data ?? []).filter((plan) => plan.plan_code !== "free" && (form.appliesTo === "all" || form.appliesTo === plan.plan_code));
  const previewDiscount = Math.min(80, Math.max(0, Number(form.discount) || 0));
  const monthlyPrice = Number(prices.premium_monthly ?? pricing.data?.find((plan) => plan.plan_code === "premium_monthly")?.amount ?? 0);
  const annualPrice = Number(prices.premium_annual ?? pricing.data?.find((plan) => plan.plan_code === "premium_annual")?.amount ?? 0);
  const annualDelta = monthlyPrice * 12 - annualPrice;
  const annualSaving = Math.max(0, annualDelta);
  const annualSavingPercent = monthlyPrice > 0 ? Math.round(annualSaving / (monthlyPrice * 12) * 100) : 0;
  const validPlanPrice = (value: string) => Number.isFinite(Number(value)) && Number(value) >= 1 && Number(value) <= 100_000;
  const campaignStartsAt = new Date(form.startsAt);
  const campaignEndsAt = new Date(form.endsAt);
  const validCampaignDates = Number.isFinite(campaignStartsAt.getTime()) && Number.isFinite(campaignEndsAt.getTime()) && campaignEndsAt > campaignStartsAt;
  const campaignPreviewState = !validCampaignDates ? "Tarihleri kontrol edin" : !form.enabled ? "Kaydedildiğinde durdurulacak" : campaignStartsAt > new Date() ? "Başlangıç tarihinde otomatik başlayacak" : campaignEndsAt <= new Date() ? "Süresi dolmuş" : "Kaydedildiğinde yayında";
  return <section id="admin-campaigns" className="scroll-mt-24 space-y-4 rounded-2xl border bg-card p-4"><div><h2 className="font-semibold">Plan fiyatları ve kampanyalar</h2><p className="mt-1 text-xs text-muted-foreground">Google Play’de gösterilen abonelik fiyatlarını ve bölgesel para birimlerini Play Console’dan yönetin. Bu ekrandaki fiyatlar uygulama içi plan kataloğu içindir; satın alım fiyatını değiştirmez.</p></div>
    <div className="grid gap-3 sm:grid-cols-2">{pricing.data?.filter((plan) => plan.plan_code !== "free").map((plan) => <form key={plan.plan_code} className="flex items-end gap-2 rounded-xl border p-3" onSubmit={(event) => { event.preventDefault(); if (validPlanPrice(prices[plan.plan_code] ?? String(plan.amount))) savePrice.mutate(plan.plan_code); }}><div className="min-w-0 flex-1"><Label htmlFor={`plan-price-${plan.plan_code}`}>{plan.plan_code === "premium_monthly" ? "Premium · aylık" : "Premium · yıllık"}</Label><Input id={`plan-price-${plan.plan_code}`} type="number" min="1" max="100000" step="0.01" value={prices[plan.plan_code] ?? String(plan.amount)} onChange={(event) => setPrices((current) => ({ ...current, [plan.plan_code]: event.target.value }))}/></div><Button size="sm" disabled={savePrice.isPending || !validPlanPrice(prices[plan.plan_code] ?? String(plan.amount))}>Fiyatı kaydet</Button></form>)}</div>
    <div className="grid gap-2 rounded-xl border bg-primary/[.035] p-3 sm:grid-cols-3"><div><p className="text-xs text-muted-foreground">Yıllık planın aylık karşılığı</p><p className="mt-1 font-semibold">{formatTL(annualPrice / 12)} / ay</p></div><div><p className="text-xs text-muted-foreground">12 aylık fiyata göre fark</p><p className="mt-1 font-semibold">{annualDelta >= 0 ? `${formatTL(annualSaving)} tasarruf` : `${formatTL(Math.abs(annualDelta))} daha yüksek`}</p></div><div><p className="text-xs text-muted-foreground">Yaklaşık indirim</p><p className="mt-1 font-semibold">%{annualSavingPercent}</p></div><p className="text-[10px] leading-relaxed text-muted-foreground sm:col-span-3">Önizleme, yukarıdaki kaydedilmiş veya henüz kaydedilmemiş fiyatları baz alır; kullanıcıya sunulan gerçek fiyat ödeme adımında sunucuda yeniden hesaplanır.</p></div>
    <form className="space-y-3 rounded-xl border p-3" onSubmit={(event) => { event.preventDefault(); if (validCampaignDates) saveCampaign.mutate(); }}><h3 className="font-medium">{form.id ? "Kampanyayı düzenle" : "Yeni kampanya oluştur"}</h3><div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label htmlFor="campaign-title">Kampanya adı</Label><Input id="campaign-title" required minLength={3} maxLength={80} placeholder="Örn. İlk yıl fırsatı" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })}/></div><div className="space-y-1"><Label htmlFor="campaign-discount">İndirim (%)</Label><Input id="campaign-discount" type="number" required min="1" max="80" value={form.discount} onChange={(event) => setForm({ ...form, discount: event.target.value })}/><div className="flex flex-wrap gap-1.5 pt-1" aria-label="Hazır indirim oranları">{[5, 10, 15, 20, 25, 30].map((discount) => <Button key={discount} type="button" size="sm" variant={Number(form.discount) === discount ? "default" : "outline"} className="h-7 px-2 text-xs" onClick={() => setForm((current) => ({ ...current, discount: String(discount) }))}>%{discount}</Button>)}</div></div><div className="space-y-1"><Label htmlFor="campaign-applies">Uygulanacak plan</Label><select id="campaign-applies" className="h-10 w-full rounded-xl border bg-background px-3 text-sm" value={form.appliesTo} onChange={(event) => setForm({ ...form, appliesTo: event.target.value })}><option value="all">Aylık ve yıllık</option><option value="premium_monthly">Yalnızca aylık</option><option value="premium_annual">Yalnızca yıllık</option></select></div><div className="space-y-1"><Label htmlFor="campaign-description">Açıklama</Label><Input id="campaign-description" maxLength={240} placeholder="Kısa kampanya açıklaması" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}/></div><div className="space-y-1"><Label htmlFor="campaign-start">Başlangıç</Label><Input id="campaign-start" type="datetime-local" required value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })}/></div><div className="space-y-1"><Label htmlFor="campaign-end">Bitiş</Label><Input id="campaign-end" type="datetime-local" required value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })}/></div></div>
      {form.startsAt && form.endsAt && new Date(form.endsAt) <= new Date(form.startsAt) && <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive/5 p-2 text-xs text-destructive">Kampanya bitişi başlangıç tarihinden sonra olmalı.</p>}
      <div className="rounded-xl bg-muted/50 p-3"><div className="flex flex-wrap items-center justify-between gap-1"><p className="text-xs font-semibold">İndirimli fiyat önizlemesi</p><span className="rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground">{campaignPreviewState}</span></div><p className="mt-1 text-[11px] text-muted-foreground">Bu yalnızca önizlemedir; tahsil edilecek fiyatı ödeme sırasında sunucu yeniden hesaplar.</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{previewPlans.map((plan) => { const basePrice = Number(prices[plan.plan_code] ?? plan.amount); const discounted = Math.round(basePrice * (100 - previewDiscount)) / 100; return <div key={plan.plan_code} className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs"><span>{plan.plan_code === "premium_monthly" ? "Aylık" : "Yıllık"}</span><span className="text-right"><strong>{formatTL(discounted)}</strong><span className="ml-2 text-muted-foreground line-through">{formatTL(basePrice)}</span></span></div>; })}</div><p className="mt-2 text-[10px] text-muted-foreground">Geçerlilik: {validCampaignDates ? `${campaignStartsAt.toLocaleString(getAppLocale())} – ${campaignEndsAt.toLocaleString(getAppLocale())}` : "Başlangıç ve bitiş zamanlarını kontrol edin."}</p></div>
      <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-muted-foreground">Hızlı süre:</span>{[7, 14, 30].map((days) => <Button key={days} type="button" size="sm" variant="outline" onClick={() => setForm((current) => ({ ...current, startsAt: localDateTime(new Date()), endsAt: localDateTime(new Date(Date.now() + days * 86_400_000)) }))}>{days} gün</Button>)}</div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.enabled} onChange={(event) => setForm({ ...form, enabled: event.target.checked })}/>Kaydeder kaydetmez etkinleştir</label><div className="flex flex-wrap gap-2"><Button disabled={saveCampaign.isPending || !validCampaignDates || Number(form.discount) < 1 || Number(form.discount) > 80}>{form.id ? "Değişiklikleri kaydet" : "Kampanyayı kaydet"}</Button>{form.id && <Button type="button" variant="outline" onClick={() => setForm((current) => ({ ...current, id: null, title: "", description: "", enabled: false }))}>Düzenlemeyi iptal et</Button>}</div></form>
    {campaigns.error && <p role="alert" className="text-sm text-destructive">Kampanyalar yüklenemedi. Veritabanı güncellemesi tamamlandıktan sonra yenileyin.</p>}
    {upcomingCampaign && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/[.035] p-3"><div><p className="text-[11px] font-medium text-muted-foreground">Sıradaki kampanya özeti</p><p className="mt-1 text-sm font-semibold">{upcomingCampaign.title} · %{upcomingCampaign.discount_percent}</p></div><div className="text-right"><p className="text-xs">{campaignStatusLabel[campaignStatus(upcomingCampaign)]}</p><p className="mt-1 text-[10px] text-muted-foreground">{campaignStatus(upcomingCampaign) === "active" ? "Bitiş" : "Başlangıç"}: {new Date(campaignStatus(upcomingCampaign) === "active" ? upcomingCampaign.ends_at : upcomingCampaign.starts_at).toLocaleString(getAppLocale())}</p></div></div>}
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[{ key: "active", label: "Yayında", tone: "text-emerald-600" }, { key: "scheduled", label: "Planlandı", tone: "text-sky-600" }, { key: "paused", label: "Durduruldu", tone: "text-muted-foreground" }, { key: "expired", label: "Süresi doldu", tone: "text-muted-foreground" }].map((item) => <button key={item.key} type="button" aria-pressed={campaignFilter === item.key} onClick={() => setCampaignFilter(item.key)} className={`rounded-xl border bg-background/50 p-3 text-left transition hover:border-primary/40 ${campaignFilter === item.key ? "border-primary/50 ring-1 ring-primary/20" : ""}`}><p className="text-[11px] text-muted-foreground">{item.label}</p><p className={`mt-1 text-lg font-bold ${item.tone}`}>{campaignCounts[item.key as keyof typeof campaignCounts]}</p></button>)}</div>
    <div className="flex flex-wrap items-center gap-2"><Input aria-label="Kampanya ara" className="min-w-44 flex-1" maxLength={100} placeholder="Kampanya adı veya açıklama ara" value={campaignSearch} onChange={(event) => setCampaignSearch(event.target.value)}/>{campaignSearch && <Button type="button" size="sm" variant="ghost" onClick={() => setCampaignSearch("")}>Aramayı temizle</Button>}<select aria-label="Kampanya sıralaması" className="h-9 rounded-xl border bg-background px-2 text-xs" value={campaignSort} onChange={(event) => setCampaignSort(event.target.value)}><option value="ending">Bitiş tarihi yakında</option><option value="newest">Başlangıç tarihi yeni</option><option value="discount">İndirim oranı yüksek</option></select><Button type="button" size="sm" variant={campaignFilter === "all" ? "default" : "outline"} onClick={() => setCampaignFilter("all")}>Tüm durumlar</Button><p className="text-xs text-muted-foreground">{filteredCampaigns.length} / {(campaigns.data ?? []).length} sonuç</p></div>
    <div className="space-y-2">{filteredCampaigns.map((campaign) => { const status = campaignStatus(campaign); const targetPlans = (pricing.data ?? []).filter((plan) => plan.plan_code !== "free" && (campaign.applies_to === "all" || campaign.applies_to === plan.plan_code)); return <article key={campaign.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-medium">{campaign.title} · %{campaign.discount_percent}</p><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${status === "active" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : status === "scheduled" ? "bg-sky-500/10 text-sky-700 dark:text-sky-300" : "bg-muted text-muted-foreground"}`}>{campaignStatusLabel[status]}</span></div><p className="text-xs text-muted-foreground">{campaign.description || "Açıklama yok"} · {new Date(campaign.starts_at).toLocaleString(getAppLocale())} – {new Date(campaign.ends_at).toLocaleString(getAppLocale())}</p><div className="mt-2 flex flex-wrap gap-1.5">{targetPlans.map((plan) => { const basePrice = Number(prices[plan.plan_code] ?? plan.amount); return <span key={plan.plan_code} className="rounded-full border bg-background px-2 py-1 text-[10px] text-muted-foreground">{plan.plan_code === "premium_monthly" ? "Aylık" : "Yıllık"}: <span className="line-through">{formatTL(basePrice)}</span> → <strong className="text-foreground">{formatTL(Math.round(basePrice * (100 - campaign.discount_percent)) / 100)}</strong></span>; })}</div></div><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => setForm({ id: campaign.id, title: campaign.title, description: campaign.description, discount: String(campaign.discount_percent), appliesTo: campaign.applies_to, startsAt: localDateTime(new Date(campaign.starts_at)), endsAt: localDateTime(new Date(campaign.ends_at)), enabled: campaign.enabled })}>Düzenle</Button><Button variant="outline" size="sm" onClick={() => setForm({ id: null, title: `${campaign.title} (kopya)`.slice(0, 80), description: campaign.description, discount: String(campaign.discount_percent), appliesTo: campaign.applies_to, startsAt: localDateTime(new Date()), endsAt: localDateTime(new Date(Date.now() + 7 * 86_400_000)), enabled: false })}><Copy className="mr-1 size-3.5"/>Kopyala</Button><Button variant="outline" size="sm" disabled={updateCampaign.isPending} onClick={() => updateCampaign.mutate({ id: campaign.id, enabled: !campaign.enabled })}>{campaign.enabled ? "Durdur" : "Etkinleştir"}</Button><Button variant="destructive" size="sm" disabled={removeCampaign.isPending} onClick={() => { if (confirm("Bu kampanya silinsin mi?")) removeCampaign.mutate(campaign.id); }}>Sil</Button></div></article>; })}{!filteredCampaigns.length && <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">Bu durumda kampanya yok.</p>}</div>
  </section>;
}

function DataHealth({ customers, expenses }: {
  customers: NonNullable<ReturnType<typeof useCustomers>["data"]>;
  expenses: NonNullable<ReturnType<typeof useExpenses>["data"]>;
}) {
  const me = useMe();
  const missingPhone = customers.filter((customer) => !customer.phone?.trim()).length;
  const missingLocation = customers.filter((customer) => customer.latitude == null || customer.longitude == null).length;
  const missingReceipt = me.data?.canUseFeature("gider_fis") ? expenses.filter((expense) => expense.amount > 500 && !expense.receipt_photo_url).length : 0;
  const missingCategory = expenses.filter((expense) => !expense.category).length;
  const checks = [["Telefonu olmayan müşteri", missingPhone], ["Konumu kayıtlı olmayan müşteri", missingLocation], ["500 ₺ üzeri fişsiz gider", missingReceipt], ["Kategorisiz gider", missingCategory]] as const;
  return <section className="space-y-3 rounded-2xl border bg-card p-4"><div className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary"/><div><h2 className="font-semibold">Veri sağlığı</h2><p className="text-xs text-muted-foreground">Mevcut kayıtlardaki eksik alanların özeti</p></div></div><div className="grid grid-cols-2 gap-2">{checks.map(([label, value]) => <div key={label} className="flex min-h-16 items-center justify-between gap-2 rounded-xl border bg-background/40 p-3"><span className="text-xs leading-snug text-muted-foreground">{label}</span><span className={`num text-lg font-bold ${value ? "text-warning" : "text-success"}`}>{value}</span></div>)}</div><p className="text-[11px] leading-relaxed text-muted-foreground">Bu özet yalnızca kayıt alanlarını sayar; belgelerin doğruluğunu veya yasal uygunluğunu denetlemez.</p></section>;
}
function AuditHistory() {
  const history = useQuery({
    queryKey: ["audit-events"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("audit_events").select("id,table_name,record_id,operation,occurred_at").order("occurred_at", { ascending: false }).limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });
  const modules: Record<string, string> = { customers: "Müşteri", transactions: "Cari hareket", expenses: "Gider", work_records: "Saha kaydı", debt_records: "Borç / alacak", debt_installments: "Taksit", debt_payments: "Ödeme", credit_card_records: "Kart / plan", bank_accounts: "Banka hesabı" };
  const actions: Record<string, string> = { INSERT: "oluşturuldu", UPDATE: "güncellendi", DELETE: "silindi" };
  const events = history.data ?? [];
  return <section className="space-y-3 rounded-2xl border bg-card p-4" aria-labelledby="audit-history-title">
    <div><h2 id="audit-history-title" className="font-semibold">İşlem geçmişi</h2><p className="mt-1 text-xs text-muted-foreground">Son 30 müşteri, saha ve finans değişikliği. Kayıtların özel alan değerleri burada tutulmaz.</p></div>
    {history.isLoading ? <div className="space-y-2" aria-label="İşlem geçmişi yükleniyor"><div className="h-10 animate-pulse rounded-xl bg-muted"/><div className="h-10 animate-pulse rounded-xl bg-muted"/></div>
      : history.isError ? <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-muted-foreground">İşlem geçmişi şu an alınamıyor. Veritabanı migration’ı tamamlandıktan sonra burada görünür.</p>
        : events.length === 0 ? <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">Henüz işlem kaydı yok.</p>
          : <ol className="max-h-80 space-y-2 overflow-y-auto">{events.map((event) => <li key={event.id} className="flex items-start justify-between gap-3 rounded-xl border bg-background/50 px-3 py-2 text-sm"><span className="min-w-0"><span className="font-medium">{modules[event.table_name] ?? "Kayıt"} {actions[event.operation] ?? "değişti"}</span><span className="ml-2 font-mono text-[10px] text-muted-foreground">{event.record_id.slice(0, 8)}</span></span><time className="shrink-0 text-right text-[11px] text-muted-foreground">{new Date(event.occurred_at).toLocaleString(getAppLocale(), { dateStyle: "short", timeStyle: "short" })}</time></li>)}</ol>}
  </section>;
}
function UsageStats({ userId }: { userId: string }) {
  const [usage, setUsage] = useState<Record<string, number>>({});
  useEffect(() => {
    const read = () => {
      try {
        const value: unknown = JSON.parse(localStorage.getItem(`saha-usage:${userId}`) ?? "{}");
        setUsage(value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, number> : {});
      } catch { setUsage({}); }
    };
    read();
    const timer = window.setInterval(read, 30_000);
    return () => window.clearInterval(timer);
  }, [userId]);
  const pages = Object.entries(usage).filter(([, seconds]) => Number.isFinite(seconds) && seconds > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const labels: Record<string, string> = { "/panel": "Panel", "/isler": "İşler", "/cari": "Cari", "/yevmiye": "Yevmiye", "/ekipman": "Ekipman", "/doviz": "Döviz", "/banka": "Kasa & Para Akışı", "/randevu": "Randevular", "/rapor": "Raporlar" };
  const duration = (seconds: number) => seconds >= 3600 ? `${(seconds / 3600).toFixed(1)} sa` : `${Math.max(1, Math.round(seconds / 60))} dk`;
  return <details className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer list-none font-semibold">Bu cihazdaki kullanım özeti</summary><p className="mt-1 text-xs text-muted-foreground">Sayfada geçirilen süre yerel depolamada tutulur, dışarı gönderilmez.</p>{pages.length ? <ul className="mt-3 space-y-2">{pages.map(([path, seconds]) => <li key={path} className="flex items-center justify-between rounded-xl bg-background/40 px-3 py-2 text-sm"><span>{labels[path] ?? path}</span><span className="num font-semibold text-primary">{duration(seconds)}</span></li>)}</ul> : <p className="mt-3 rounded-xl border border-dashed p-3 text-center text-xs text-muted-foreground">Kullanım özeti oluşturmak için uygulamayı kullanmaya devam edin.</p>}</details>;
}
const launchChecklistGroups = [
  {
    title: "Kod ve kalite",
    items: [
      ["types", "TypeScript denetimi temiz", "Derlemenin geçmesi tek başına tip hatası olmadığını göstermez."],
      ["tests", "Otomatik testler başarılı", "Özellikle oturum, ekip yetkileri ve finans hesaplarını kontrol edin."],
      ["review", "Değişiklikler gözden geçirildi", "Son değişiklikleri ve bağımlılık güncellemelerini inceleyin."],
    ],
  },
  {
    title: "Veritabanı ve güvenlik",
    items: [
      ["migrations", "Bekleyen Supabase migrasyonları uygulandı", "Migration geçmişi ile kod deposundaki SQL dosyalarını karşılaştırın."],
      ["rls", "RLS ve ekipler arası veri ayrımı doğrulandı", "Usta ve çırak hesaplarıyla başka ekibin kayıtlarına erişilemediğini deneyin."],
      ["storage", "Dosya depolama izinleri ve bağlantı süreleri doğrulandı", "Dekont ve fotoğrafların yetkisiz, herkese açık URL ile açılmadığını kontrol edin."],
      ["backup", "Yedekleme ve geri yükleme yolu doğrulandı", "Yedeğin alınabildiğini ve geri yüklemenin nasıl yapılacağını belgeleyin."],
    ],
  },
  {
    title: "Oturum ve dayanıklılık",
    items: [
      ["auth", "Apple, Google ve parola girişi ile kalıcı oturum denendi", "Android uygulamasında OAuth dönüşünü, tarayıcıyı kapatıp açmayı ve çıkışı kontrol edin."],
      ["device-lock", "Cihaz kilidi ve biyometrik yedek akışı denendi", "Desteklenmeyen cihazda PIN/parola geri dönüşünü doğrulayın."],
      ["offline", "Çevrimdışı kuyruk yeniden deneme ve çift kayıt açısından denendi", "Bağlantı kesip kayıt oluşturun; yeniden bağlanınca bir kez eşitlendiğini doğrulayın."],
      ["monitoring", "Hata kayıtları ve izleme kişisel veriyi açığa çıkarmıyor", "İstemci ve sunucu loglarında parola, token ve finans verisi olmadığını kontrol edin."],
    ],
  },
  {
    title: "Ürün, erişilebilirlik ve mevzuat",
    items: [
      ["pwa", "Mobil PWA kurulumu ve güncellemesi doğrulandı", "Eski service worker önbelleğinden yeni sürüme geçişi de deneyin."],
      ["a11y", "Klavye, kontrast ve azaltılmış hareket kontrol edildi", "Telefon ve masaüstünde temel ekranları gözden geçirin."],
      ["finance", "Finans hesapları ve PDF raporları örneklerle mutabık", "Kasa ve uygulama içi gelir-gider örneklerini çıktıyla karşılaştırın."],
      ["privacy", "KVKK, saklama, dışa aktarma ve silme süreçleri gözden geçirildi", "Gerekli aydınlatma, saklama süresi ve kullanıcı taleplerini doğrulayın."],
      ["play-financial", "Google Play finansal özellik beyanı ve Data safety eşleştirildi", "Play Console beyanlarını uygulamanın gerçek işlevleriyle karşılaştırıp yanlış finansal hizmet iddiası olmadığını doğrulayın."],
    ],
  },
  {
    title: "Canlı kullanım provası",
    items: [
      ["smoke", "Uçtan uca canlı prova tamamlandı", "Giriş, iş oluşturma, tahsilat, Kasa & Para Akışı’i, çıkış ve yeniden girişi deneyin."],
      ["support", "Sorun bildirme ve geri alma adımları hazır", "Sürüm sorunu halinde kimin ne yapacağını ve önceki sürüme dönüşü belirleyin."],
    ],
  },
] as const;
const launchChecklistIds: Set<string> = new Set(launchChecklistGroups.flatMap((group) => group.items.map(([id]) => id)));

function LaunchReadinessChecklist({
  value,
  onChange,
  onSave,
  saving,
}: {
  value: string;
  onChange: (value: string) => void;
  onSave: () => void;
  saving: boolean;
}) {
  const checked = (() => {
    try {
      const parsed: unknown = JSON.parse(value || "[]");
      return new Set(Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string" && launchChecklistIds.has(item)) : []);
    } catch {
      return new Set<string>();
    }
  })();
  const total = launchChecklistGroups.reduce((sum, group) => sum + group.items.length, 0);
  const completed = checked.size;
  const toggle = (id: string) => {
    const next = new Set(checked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(JSON.stringify([...next]));
  };

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-primary/10 p-2 text-primary"><ShieldCheck className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Canlıya çıkış kontrol listesi</h2>
          <p className="mt-1 text-sm text-muted-foreground">Yayın öncesi teknik, güvenlik ve kullanım kontrollerini takip edin.</p>
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums">{completed}/{total}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Kontrol listesi ilerlemesi" aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed}>
        <div className="liquid-fill h-full rounded-full" style={{ width: `${Math.min(100, (completed / total) * 100)}%` }} />
      </div>
      <div className="space-y-2">
        {launchChecklistGroups.map((group) => {
          const groupDone = group.items.filter(([id]) => checked.has(id)).length;
          return (
            <details key={group.title} className="rounded-xl border px-3">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                <span>{group.title}</span><span className="text-xs text-muted-foreground">{groupDone}/{group.items.length}</span>
              </summary>
              <div className="space-y-2 pb-3">
                {group.items.map(([id, title, hint]) => (
                  <label key={id} className="flex cursor-pointer gap-3 rounded-xl bg-muted/40 p-3">
                    <input className="mt-0.5 size-4 shrink-0 accent-primary" type="checkbox" checked={checked.has(id)} onChange={() => toggle(id)} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-medium">{checked.has(id) && <CheckCircle2 className="size-4 shrink-0 text-primary" />}{title}</span>
                      <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </details>
          );
        })}
      </div>
      <div className="flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-muted-foreground">Bu liste kontrolleri kaydeder; işaretler otomatik doğrulama veya güvenlik sertifikası anlamına gelmez.</p>
        <Button type="button" className="shrink-0" disabled={saving} onClick={onSave}><Save className="size-4" />{saving ? "Kaydediliyor…" : "İlerlemeyi kaydet"}</Button>
      </div>
    </section>
  );
}
function AccessibilitySettings() {
  const [scale, setScale] = useState(() => { try { return localStorage.getItem("saha-text-scale") ?? "normal"; } catch { return "normal"; } });
  const [vision, setVision] = useState(() => { try { return localStorage.getItem("saha-color-vision") ?? (localStorage.getItem("saha-colorblind") === "true" ? "deuteranopia" : "standard"); } catch { return "standard"; } });
  const [highContrast, setHighContrast] = useState(() => { try { return localStorage.getItem("saha-high-contrast") === "true"; } catch { return false; } });
  useEffect(() => {
    document.documentElement.dataset.textScale = scale;
    document.documentElement.dataset.colorVision = vision;
    document.documentElement.dataset.highContrast = highContrast ? "true" : "false";
    try { localStorage.setItem("saha-text-scale", scale); localStorage.setItem("saha-color-vision", vision); localStorage.setItem("saha-high-contrast", String(highContrast)); } catch { /* browser storage can be disabled */ }
  }, [scale, vision, highContrast]);
  const scales = [["tiny", "Çok küçük · 12px"], ["small", "Küçük · 14px"], ["normal", "Normal · 16px"], ["large", "Büyük · 18px"], ["xlarge", "Çok büyük · 20px"], ["accessible", "Erişilebilir · 22px"], ["lowvision", "Görme güçlüğü · 26px"]] as const;
  const changeScale = (direction: -1 | 1) => { const index = scales.findIndex(([id]) => id === scale); setScale(scales[Math.max(0, Math.min(scales.length - 1, (index < 0 ? 2 : index) + direction))]![0]); };
  return <div className="space-y-3 rounded-2xl border bg-card p-4"><div><h3 className="font-semibold">Erişilebilirlik</h3><p className="text-xs text-muted-foreground">Seçimler bu cihazda saklanır ve anında uygulanır.</p></div><div className="space-y-2"><Label htmlFor="text-scale">Metin boyutu</Label><div className="flex gap-2"><Button type="button" variant="outline" aria-label="Metin boyutunu küçült" onClick={() => changeScale(-1)}>A−</Button><select id="text-scale" className="h-11 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm" value={scale} onChange={(event) => setScale(event.target.value)}>{scales.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select><Button type="button" variant="outline" aria-label="Metin boyutunu büyüt" onClick={() => changeScale(1)}>A+</Button></div><p className="rounded-lg bg-secondary/60 p-2 text-[length:1em]">Örnek metin · seçili boyut anında uygulanır.</p></div><div className="space-y-2"><Label htmlFor="color-vision">Renk ayırt etme paleti</Label><select id="color-vision" className="h-11 w-full rounded-xl border bg-background px-3 text-sm" value={vision} onChange={(event) => setVision(event.target.value)}><option value="standard">Standart</option><option value="deuteranopia">Kırmızı-yeşil · deuteranopi</option><option value="protanopia">Kırmızı-yeşil · protanopi</option><option value="tritanopia">Mavi-sarı · tritanopi</option></select><p className="text-[11px] text-muted-foreground">Durum renkleri her palette farklı tonlara çevrilir ve ikon/metin işaretleri korunur; tıbbi renk testi değildir.</p></div><label className="flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3"><span><span className="block text-sm font-medium">Yüksek kontrast</span><span className="text-xs text-muted-foreground">Metin, sınır ve klavye odaklarını belirginleştir</span></span><input type="checkbox" checked={highContrast} onChange={(event) => setHighContrast(event.target.checked)}/></label></div>;
}

const mobileNavigationChoices = [
  ["/panel", "Panel"], ["/isler", "İşler"], ["/cari", "Cari"], ["/yevmiye", "Yevmiye"], ["/ekipman", "Ekipman"], ["/doviz", "Döviz"],
  ["/randevu", "Randevular"], ["/rapor", "Rapor"], ["/banka", "Kasa & Para Akışı"], ["/giderler", "Giderler"], ["/hava", "Hava"], ["/borc", "Borç"], ["/ayarlar", "Ayarlar"], ["/alim", "Alım & stok"], ["/puantaj", "Puantaj"], ["/hesaplayici", "Maliyet"],
] as const;
const defaultMobileNavigation = ["/panel", "/isler", "/cari", "/yevmiye", "/ekipman"];
function NavigationSettings() {
  const me = useMe();
  const settings = useRecords("settings");
  const save = useSaveRecord("settings");
  const [selected, setSelected] = useState<string[]>(() => { try { const saved = localStorage.getItem("saha-mobile-nav"); const list = saved?.split("|").filter((path) => mobileNavigationChoices.some(([route]) => route === path)); return list?.length === 5 ? list : [...defaultMobileNavigation]; } catch { return [...defaultMobileNavigation]; } });
  const [quickAdd, setQuickAdd] = useState(() => { try { return localStorage.getItem("saha-mobile-quick-add") !== "false"; } catch { return true; } });
  const [toolbarPosition, setToolbarPosition] = useState<"top" | "bottom" | "left" | "right">(() => { try { const value = localStorage.getItem("saha-toolbar-position"); return value === "bottom" || value === "left" || value === "right" ? value : "top"; } catch { return "top"; } });
  const [dragged, setDragged] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const row = settings.data?.find((item) => item.payload.key === "navigation-preferences");
  useEffect(() => {
    if (typeof row?.payload.mobile_nav === "string") {
      const list = row.payload.mobile_nav.split("|").filter((path) => mobileNavigationChoices.some(([route]) => route === path));
      if (list.length === 5) setSelected(list);
    }
    if (typeof row?.payload.quick_add_visible === "boolean") setQuickAdd(row.payload.quick_add_visible);
    if (row?.payload.toolbar_position === "top" || row?.payload.toolbar_position === "bottom" || row?.payload.toolbar_position === "left" || row?.payload.toolbar_position === "right") setToolbarPosition(row.payload.toolbar_position);
  }, [row]);
  function move(path: string, target: number) {
    setSelected((current) => { const from = current.indexOf(path); if (from < 0 || target < 0 || target >= current.length) return current; const next = [...current]; next.splice(from, 1); next.splice(target, 0, path); return next; });
  }
  async function persist() {
    if (selected.length !== 5 || !me.data?.id) { toast.error("Alt menüde tam 5 sayfa seçin."); return; }
    setBusy(true);
    try {
      await save.mutateAsync({ id: row?.id, owner_id: me.data.id, payload: { ...(row?.payload ?? {}), key: "navigation-preferences", mobile_nav: selected.join("|"), quick_add_visible: quickAdd, toolbar_position: toolbarPosition } });
      try { localStorage.setItem("saha-mobile-nav", selected.join("|")); localStorage.setItem("saha-mobile-quick-add", String(quickAdd)); localStorage.setItem("saha-toolbar-position", toolbarPosition); } catch { /* cloud preference is primary */ }
      toast.success("Gezinme tercihiniz kaydedildi.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Gezinme tercihi kaydedilemedi."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 rounded-2xl border bg-card p-4"><div><h3 className="font-semibold">Araç çubuğu konumu</h3><p className="text-xs text-muted-foreground">Arama yanındaki hızlı erişim düğmelerini ekranın üstüne, altına, soluna veya sağına taşıyın. Ana sekmelerin yeri değişmez.</p></div><label className="block space-y-1.5 text-sm font-medium" htmlFor="toolbar-position">Hızlı erişim konumu<select id="toolbar-position" className="h-11 w-full rounded-xl border bg-background px-3" value={toolbarPosition} onChange={(event) => setToolbarPosition(event.target.value as "top" | "bottom" | "left" | "right")}><option value="top">Üstte</option><option value="bottom">Altta</option><option value="left">Solda</option><option value="right">Sağda</option></select></label><div><h3 className="font-semibold">Mobil alt menü</h3><p className="text-xs text-muted-foreground">En sık kullandığınız 5 bölümü seçip sıralayın. Diğer tüm bölümler “Daha fazla” menüsünde kalır.</p></div><div className="space-y-1.5" aria-label="Seçili alt menü sırası">{selected.map((path, index) => <div key={path} draggable onDragStart={() => setDragged(path)} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (dragged) move(dragged, index); setDragged(null); }} className="flex min-h-11 items-center gap-2 rounded-xl border bg-background px-2.5"><span aria-hidden="true" className="select-none text-muted-foreground">⠿</span><span className="flex-1 text-sm font-medium">{mobileNavigationChoices.find(([route]) => route === path)?.[1] ?? path}</span><button type="button" disabled={index === 0} onClick={() => move(path, index - 1)} className="min-h-9 rounded-lg px-2 text-xs text-primary disabled:opacity-35" aria-label="Yukarı taşı">Yukarı</button><button type="button" disabled={index === selected.length - 1} onClick={() => move(path, index + 1)} className="min-h-9 rounded-lg px-2 text-xs text-primary disabled:opacity-35" aria-label="Aşağı taşı">Aşağı</button><button type="button" onClick={() => setSelected((current) => current.filter((route) => route !== path))} className="min-h-9 rounded-lg px-2 text-xs text-destructive" aria-label={`${mobileNavigationChoices.find(([route]) => route === path)?.[1]} seçimini kaldır`}>Kaldır</button></div>)}</div><div className="grid grid-cols-2 gap-2">{mobileNavigationChoices.filter(([path]) => !selected.includes(path)).map(([path, label]) => <label key={path} className="flex min-h-10 items-center gap-2 rounded-lg border px-2 text-xs"><input type="checkbox" checked={false} disabled={selected.length >= 5} onChange={() => { if (selected.length < 5) setSelected((current) => [...current, path]); }}/>{label}</label>)}</div><p className="text-[11px] text-muted-foreground">Seçili: {selected.length}/5 · Sıralamayı sürükleyerek veya Yukarı/Aşağı düğmeleriyle değiştirebilirsiniz.</p><label className="flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3"><span className="text-sm font-medium">Ortadaki hızlı ekle düğmesi</span><input type="checkbox" checked={quickAdd} onChange={(event) => setQuickAdd(event.target.checked)}/></label><div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setSelected([...defaultMobileNavigation])}>Varsayılana dön</Button><Button type="button" disabled={busy || selected.length !== 5} onClick={() => void persist()}>{busy ? "Kaydediliyor…" : "Gezinmeyi kaydet"}</Button></div></section>;
}

function BusinessProfilesSettings() {
  const me = useMe();
  const profileState = useBusinessProfile();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [currency, setCurrency] = useState("TRY");
  const [hourlyRate, setHourlyRate] = useState("");
  const [saving, setSaving] = useState(false);
  const [renames, setRenames] = useState<Record<string, string>>({});
  const [details, setDetails] = useState<Record<string, { phone: string; currency: string; hourlyRate: string }>>({});
  const profileBackendReady = profileState.isUsta || profileState.loading;
  async function createProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || !me.data?.id) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("business_profiles").insert({ team_id: me.data.id, created_by: me.data.id, name: cleanName, description: description.trim() || null, phone: phone.trim() || null, currency, default_hourly_rate: hourlyRate ? Number(hourlyRate) : null });
      if (error) throw error;
      setName(""); setDescription(""); setPhone(""); setCurrency("TRY"); setHourlyRate("");
      await qc.invalidateQueries({ queryKey: ["business-profiles", me.data.id] });
      toast.success("Usta profili oluşturuldu.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Profil oluşturulamadı."); }
    finally { setSaving(false); }
  }
  async function updateProfile(id: string, update: { name?: string; is_archived?: boolean; phone?: string | null; currency?: string; default_hourly_rate?: number | null }) {
    setSaving(true);
    try {
      const { error } = await supabase.from("business_profiles").update({ ...update, updated_at: new Date().toISOString() }).eq("id", id).eq("team_id", me.data?.id ?? "");
      if (error) throw error;
      if (update.is_archived && profileState.activeProfileId === id) {
        const next = profileState.profiles.find((profile) => profile.is_default && !profile.is_archived && profile.id !== id);
        if (next && !profileState.switchProfile(next.id)) return false;
      }
      await qc.invalidateQueries({ queryKey: ["business-profiles", me.data?.id] });
      toast.success(update.is_archived === undefined ? (update.name ? "Profil adı güncellendi." : "Profil bilgileri güncellendi.") : update.is_archived ? "Profil arşivlendi; geçmiş kayıtlar korundu." : "Profil yeniden etkinleştirildi.");
      return true;
    } catch (error) { toast.error(error instanceof Error ? error.message : "Profil güncellenemedi."); return false; }
    finally { setSaving(false); }
  }
  async function setDefaultProfile(id: string) {
    setSaving(true);
    try {
      const { data, error } = await supabase.rpc("set_default_business_profile", { _profile_id: id });
      if (error) throw error;
      if (data) profileState.switchProfile(data, false);
      await qc.invalidateQueries({ queryKey: ["business-profiles", me.data?.id] });
      toast.success("Varsayılan giriş profili değiştirildi.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Varsayılan profil değiştirilemedi."); }
    finally { setSaving(false); }
  }
  async function removeProfile(profile: typeof profileState.profiles[number]) {
    if (!window.confirm(`“${profile.name}” profili etkin listeden kaldırılacak. Geçmiş iş, yevmiye ve cari kayıtları korunacak. Devam edilsin mi?`)) return;
    setSaving(true);
    try {
      const { data, error } = await supabase.rpc("archive_business_profile", { _profile_id: profile.id });
      if (error) throw error;
      if (profileState.activeProfileId === profile.id && data) profileState.switchProfile(data, false);
      await qc.invalidateQueries({ queryKey: ["business-profiles", me.data?.id] });
      toast.success("Profil etkin listeden kaldırıldı; geçmiş kayıtlar korundu.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Profil kaldırılamadı."); }
    finally { setSaving(false); }
  }
  const activeCount = profileState.profiles.filter((profile) => !profile.is_archived).length;
  return <section className="space-y-3 rounded-2xl border bg-card p-4">
    <div><h2 className="font-semibold">Usta / işletme profilleri</h2><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Her profilin işleri, randevuları, yevmiyesi, gideri ve cari hareketleri ayrı kapsamda tutulur. Varsayılan giriş profilini değiştirebilir, profili etkin listeden kaldırabilirsiniz. Kaldırılan profilin geçmiş kayıtları korunur.</p></div>
    {!profileBackendReady && !profileState.loading && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100" role="status">Profil tablosu henüz erişilebilir değil. Uygulama eski kayıt görünümünde çalışıyor; 0016 migration uygulanıp erişim sağlandığında profil yönetimi açılacak.</p>}
    <form onSubmit={(event) => void createProfile(event)} className="grid gap-2 sm:grid-cols-2">
      <Input aria-label="Yeni profil adı" value={name} maxLength={100} required placeholder="Örn. Ahmet Usta" onChange={(event) => setName(event.target.value)}/>
      <Input aria-label="Profil telefonu (isteğe bağlı)" value={phone} maxLength={40} placeholder="Telefon (isteğe bağlı)" onChange={(event) => setPhone(event.target.value)}/>
      <Input aria-label="Profil açıklaması (isteğe bağlı)" className="sm:col-span-2" value={description} maxLength={300} placeholder="İşletme açıklaması (isteğe bağlı)" onChange={(event) => setDescription(event.target.value)}/>
      <select aria-label="Profil varsayılan para birimi" value={currency} onChange={(event) => setCurrency(event.target.value)} className="h-11 rounded-xl border bg-background px-3 text-sm"><option value="TRY">TRY · Türk lirası</option><option value="USD">USD · ABD doları</option><option value="EUR">EUR · Euro</option><option value="GBP">GBP · İngiliz sterlini</option></select>
      <Input aria-label="Varsayılan saat ücreti (isteğe bağlı)" type="number" min="0" step="0.01" value={hourlyRate} placeholder="Varsayılan saat ücreti (isteğe bağlı)" onChange={(event) => setHourlyRate(event.target.value)}/>
      <Button type="submit" disabled={!profileBackendReady || saving || !name.trim()} className="sm:col-span-2"><Plus className="size-4"/>Profil ekle</Button>
    </form>
    {profileState.loading ? <p className="text-sm text-muted-foreground">Profiller yükleniyor…</p> : <ul className="space-y-2">{profileState.profiles.map((profile) => { const nextName = renames[profile.id]?.trim() ?? ""; const initial = { phone: profile.phone ?? "", currency: profile.currency, hourlyRate: profile.default_hourly_rate == null ? "" : String(profile.default_hourly_rate) }; const draft = details[profile.id] ?? initial; const detailsChanged = draft.phone !== initial.phone || draft.currency !== initial.currency || draft.hourlyRate !== initial.hourlyRate; return <li key={profile.id} className="grid gap-2 rounded-xl border p-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex flex-wrap items-center gap-2">
      <Input aria-label={`${profile.name} profil adı`} className="min-w-40 flex-1" maxLength={100} value={renames[profile.id] ?? profile.name} onChange={(event) => setRenames((current) => ({ ...current, [profile.id]: event.target.value }))}/>
      <span className="text-[10px] text-muted-foreground">{profile.is_default ? "Varsayılan giriş profili" : profile.is_archived ? "Arşivli · geçmiş kayıtlar korunuyor" : "Etkin profil"}</span>
      {renames[profile.id] !== undefined && nextName !== profile.name && <Button type="button" size="sm" variant="secondary" disabled={saving || !nextName} onClick={() => { if (!nextName) return; void updateProfile(profile.id, { name: nextName }).then((saved) => { if (saved) setRenames((current) => { const next = { ...current }; delete next[profile.id]; return next; }); }); }}><Save className="size-4"/>Adı kaydet</Button>}
      {!profile.is_archived && !profile.is_default && <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => void setDefaultProfile(profile.id)}><Star className="size-4"/>Varsayılan yap</Button>}
      {profile.is_archived ? <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => void updateProfile(profile.id, { is_archived: false })}><ArchiveRestore className="size-4"/>Etkinleştir</Button> : <Button type="button" size="sm" variant="outline" disabled={saving || (profile.is_default && activeCount <= 1)} title={profile.is_default && activeCount <= 1 ? "Önce yeni bir profil oluşturun." : ""} onClick={() => void removeProfile(profile)}><Trash2 className="size-4"/>Profili kaldır</Button>}
      </div>
      {!profile.is_archived && <div className="grid gap-2 sm:col-span-2 sm:grid-cols-[1fr_1fr_1fr_auto]"><Input aria-label={`${profile.name} telefon`} maxLength={40} value={draft.phone} placeholder="Telefon" onChange={(event) => setDetails((current) => ({ ...current, [profile.id]: { ...draft, phone: event.target.value } }))}/><select aria-label={`${profile.name} varsayılan para birimi`} value={draft.currency} onChange={(event) => setDetails((current) => ({ ...current, [profile.id]: { ...draft, currency: event.target.value } }))} className="h-11 rounded-xl border bg-background px-3 text-sm"><option value="TRY">TRY</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option></select><Input aria-label={`${profile.name} varsayılan saat ücreti`} type="number" min="0" step="0.01" value={draft.hourlyRate} placeholder="Varsayılan saat ücreti" onChange={(event) => setDetails((current) => ({ ...current, [profile.id]: { ...draft, hourlyRate: event.target.value } }))}/><Button type="button" size="sm" variant="secondary" disabled={saving || !detailsChanged} onClick={() => void updateProfile(profile.id, { phone: draft.phone.trim() || null, currency: draft.currency, default_hourly_rate: draft.hourlyRate ? Number(draft.hourlyRate) : null }).then((saved) => { if (saved) setDetails((current) => { const next = { ...current }; delete next[profile.id]; return next; }); })}><Save className="size-4"/>Detayları kaydet</Button></div>}
    </li>; })}</ul>}
  </section>;
}
const themeChoices = [
  ["ocean", "Okyanus", "Mavi · turkuaz"],
  ["forest", "Orman", "Yeşil · doğal"],
  ["sunset", "Gün batımı", "Turuncu · sıcak"],
  ["lilac", "Leylak", "Mor · yumuşak"],
  ["dawn", "Şafak", "Mercan · canlı"],
  ["twilight", "Alacakaranlık", "Çivit · sakin"],
  ["gold", "Altın", "Sarı · enerjik"],
  ["burgundy", "Bordo", "Şarap · sofistike"],
] as const;
function ThemeSettings({ value, onChange, mode, onModeChange, animationMode, onAnimationModeChange }: { value: string; onChange: (value: string) => void; mode: string; onModeChange: (value: string) => void; animationMode: "full" | "subtle" | "off"; onAnimationModeChange: (value: "full" | "subtle" | "off") => void }) {
  const themes = [["obsidian", "Obsidyen Koyu"], ["emerald", "Zümrüt Gece"], ["soft-light", "Yumuşak Açık"]] as const;
  return <div className="space-y-3 rounded-2xl border bg-card p-4"><div><h3 className="font-semibold">Görünüm</h3><p className="text-xs text-muted-foreground">Temayı ve hareket seviyesini anında değiştir.</p></div><div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{themes.map(([id, label]) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => { onModeChange(id); window.requestAnimationFrame(() => feedback.toggle()); }} className={`min-h-12 rounded-xl border px-3 text-sm font-semibold transition active:scale-[.98] ${mode === id ? "border-primary bg-primary/10 ring-1 ring-primary/40" : "bg-background/40 hover:bg-accent/60"}`}>{label}<span className="mt-1 block text-[10px] font-normal text-muted-foreground">Anlık önizleme</span></button>)}</div><div className="grid grid-cols-3 gap-2">{([ ["full", "Tam akıcı"], ["subtle", "Sade"], ["off", "Kapalı"] ] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={animationMode === id} onClick={() => { onAnimationModeChange(id); window.requestAnimationFrame(() => feedback.toggle()); }} className={`min-h-11 rounded-xl border px-2 text-xs font-semibold transition active:scale-[.98] ${animationMode === id ? "border-primary bg-primary/10 ring-1 ring-primary/40" : "bg-background/40 hover:bg-accent/60"}`}>Animasyon: {label}</button>)}</div><div><h3 className="mb-2 font-semibold">Vurgu rengi</h3><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{themeChoices.map(([id, label, description]) => <button key={id} type="button" onClick={() => { onChange(id); window.requestAnimationFrame(() => feedback.toggle()); }} aria-pressed={value === id} className={`group flex min-h-14 items-center gap-2 rounded-xl border px-3 text-left transition duration-200 active:scale-[.98] motion-reduce:transition-none ${value === id ? "border-primary bg-primary/10 ring-1 ring-primary/40" : "bg-background/40 hover:bg-accent/60"}`}><span className="size-4 shrink-0 rounded-full shadow-sm transition-transform duration-200 group-active:scale-125" style={{ background: `var(--theme-${id}, var(--primary))` }}/><span className="min-w-0"><span className="block text-sm font-semibold">{label}</span><span className="block truncate text-[10px] text-muted-foreground">{description}</span></span></button>)}</div></div></div>;
}
type WorkDay = { open: boolean; start: string; end: string };
type WorkHours = { days: WorkDay[]; holidays: Array<{ date: string; label: string }> };
const defaultWorkHours: WorkHours = { days: [{ open: true, start: "08:00", end: "18:00" }, { open: true, start: "08:00", end: "18:00" }, { open: true, start: "08:00", end: "18:00" }, { open: true, start: "08:00", end: "18:00" }, { open: true, start: "08:00", end: "18:00" }, { open: true, start: "09:00", end: "14:00" }, { open: false, start: "09:00", end: "14:00" }], holidays: [] };
function readWorkHours(value: string): WorkHours {
  if (!value) return defaultWorkHours;
  try { const parsed = JSON.parse(value) as Partial<WorkHours>; return { days: Array.from({ length: 7 }, (_, index) => ({ ...defaultWorkHours.days[index]!, ...(parsed.days?.[index] ?? {}) })), holidays: Array.isArray(parsed.holidays) ? parsed.holidays.filter((holiday) => Boolean(holiday.date) && Boolean(holiday.label)) : [] }; }
  catch { return defaultWorkHours; }
}
function BusinessHoursSettings({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [holidayDate, setHolidayDate] = useState(""); const [holidayLabel, setHolidayLabel] = useState("");
  const data = readWorkHours(value);
  const write = (next: WorkHours) => onChange(JSON.stringify(next));
  const days = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
  function addHoliday() { if (!holidayDate || !holidayLabel.trim()) return; if (data.holidays.some((holiday) => holiday.date === holidayDate)) return void toast.error("Bu tarih zaten tatil listesinde."); write({ ...data, holidays: [...data.holidays, { date: holidayDate, label: holidayLabel.trim().slice(0, 80) }].sort((a, b) => a.date.localeCompare(b.date)) }); setHolidayDate(""); setHolidayLabel(""); }
  return <details className="space-y-3 rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">Çalışma saatleri ve tatiller</summary><p className="text-xs text-muted-foreground">Kapalı gün veya saat aralığı dışındaki randevular engellenir. Resmî tatilleri her yıl kontrol edip ekleyin.</p><div className="space-y-2">{days.map((day, index) => { const schedule = data.days[index] ?? defaultWorkHours.days[index]!; return <div key={day} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-xl border p-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={schedule.open} onChange={(event) => write({ ...data, days: data.days.map((entry, i) => i === index ? { ...entry, open: event.target.checked } : entry) })}/>{day}</label>{schedule.open && <><Input aria-label={`${day} açılış saati`} type="time" value={schedule.start} onChange={(event) => write({ ...data, days: data.days.map((entry, i) => i === index ? { ...entry, start: event.target.value } : entry) })}/><Input aria-label={`${day} kapanış saati`} type="time" value={schedule.end} onChange={(event) => write({ ...data, days: data.days.map((entry, i) => i === index ? { ...entry, end: event.target.value } : entry) })}/></>}</div>; })}</div><div className="space-y-2 border-t pt-3"><h3 className="text-sm font-semibold">Özel tatiller</h3><div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><Input type="date" aria-label="Tatil tarihi" value={holidayDate} onChange={(event) => setHolidayDate(event.target.value)}/><Input aria-label="Tatil adı" value={holidayLabel} maxLength={80} placeholder="Şirket tatili" onChange={(event) => setHolidayLabel(event.target.value)}/><Button type="button" variant="secondary" onClick={addHoliday}><Plus/>Ekle</Button></div>{data.holidays.map((holiday) => <div key={holiday.date} className="flex items-center justify-between gap-2 text-sm"><span>{holiday.date} · {holiday.label}</span><Button type="button" variant="ghost" size="icon" aria-label={`${holiday.label} tatilini sil`} onClick={() => write({ ...data, holidays: data.holidays.filter((entry) => entry.date !== holiday.date) })}><X className="size-4"/></Button></div>)}</div></details>;
}
function TemplateEditor({
  template,
  onSave,
}: {
  template: { title: string; body: string };
  onSave: (body: string) => void;
}) {
  const [body, setBody] = useState(template.body);
  return (
    <details className="border-b pb-3">
      <summary className="cursor-pointer text-sm font-medium">{template.title}</summary>
      <Textarea className="my-3" rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
      <Button variant="secondary" size="sm" onClick={() => onSave(body)}>
        <Save />
        Kaydet
      </Button>
    </details>
  );
}

function BrowserPermissionSettings() {
  const [states, setStates] = useState<Record<string, string>>({ camera: "unknown", microphone: "unknown", geolocation: "unknown" });
  useEffect(() => {
    if (!navigator.permissions) return;
    let active = true;
    const subscriptions: Array<{ key: string; status: PermissionStatus }> = [];
    const refresh = () => { if (active) setStates(Object.fromEntries(subscriptions.map(({ key, status }) => [key, status.state]))); };
    void Promise.all(([["camera", "Kamera"], ["microphone", "Mikrofon"], ["geolocation", "Konum"]] as const).map(async ([key]) => {
      try { const status = await navigator.permissions.query({ name: key as PermissionName }); if (active) { subscriptions.push({ key, status }); status.addEventListener("change", refresh); } }
      catch { /* Permission status is not supported by every browser. */ }
    })).then(refresh);
    return () => { active = false; subscriptions.forEach(({ status }) => status.removeEventListener("change", refresh)); };
  }, []);
  const items = [
    ["camera", "Kamera", "QR ve barkod tarama; kamera yalnızca tarama sırasında açılır."],
    ["microphone", "Mikrofon", "Sesli komut/not; arka planda dinleme yapılmaz."],
    ["geolocation", "Konum", "Yalnızca kullanıcı mevcut konum düğmesine bastığında seçili kayda eklenir."],
  ] as const;
  const label = (state: string) => state === "granted" ? "İzin verildi" : state === "denied" ? "Engellendi" : state === "prompt" ? "Henüz karar verilmedi" : "Tarayıcı durumu bildirmiyor";
  return <section className="space-y-3 rounded-2xl border bg-card p-4"><div><h2 className="font-semibold">İzinler ve veri kullanımı</h2><p className="mt-1 text-sm text-muted-foreground">İzinler özellik kullanılırken istenir; burada durum yalnızca okunur, hiçbir izin kendiliğinden açılmaz.</p></div><div className="grid gap-2 sm:grid-cols-3">{items.map(([key, name, purpose]) => <article key={key} className="rounded-xl border bg-background p-3"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{name}</h3><span className="text-[10px] text-muted-foreground">{label(states[key] ?? "unknown")}</span></div><p className="mt-2 text-xs leading-5 text-muted-foreground">{purpose}</p></article>)}</div><p className="text-xs text-muted-foreground">İzni değiştirmek için tarayıcı adres çubuğundaki site izinlerini kullanın. Uygulama arka plan konumu veya arka plan mikrofonu istemez.</p></section>;
}
