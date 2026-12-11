import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Activity, Banknote, BriefcaseBusiness, CalendarDays, Check, ChevronRight, CircleHelp, Cpu, Gauge, Headphones, Landmark, Mic, MicOff, Send, ShieldCheck, Sparkles, Users, Wallet, Wrench, X, Cloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMe } from "@/hooks/use-me";
import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { formatTL, todayISO } from "@/lib/finance";
import { useMembers } from "@/lib/job-fields";
import { maintenanceStatus, payrollEntryAmount, useRecords, useSaveRecord, type WorkRecord } from "@/lib/work";
import { parseVoiceJob } from "@/lib/voice-job";
import { forecastRevenueNext30Days } from "@/lib/revenue-forecast";
import { supabase } from "@/integrations/supabase/client";
import { useBusinessProfile } from "@/lib/work-profile-context";

type Scope = "work" | "customers" | "finance" | "debt" | "equipment" | "attendance";
type HubTab = { id: Scope; label: string; icon: typeof BriefcaseBusiness; route: string; summary: string; prompts: string[] };
type ChatMessage = { id: number; role: "user" | "assistant"; text: string; action?: { label: string; route: string; event?: string } };
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start(): void; stop(): void };
type RecognitionCtor = new () => Recognition;

const TABS: HubTab[] = [
  { id: "work", label: "Yevmiye & İşler", icon: BriefcaseBusiness, route: "/yevmiye", summary: "İş yoğunluğunu, çalışma kayıtlarını ve yevmiye toplamlarını birlikte inceleyin.", prompts: ["Bu ayki toplam yevmiyeyi özetle", "Açık işlerimi göster", "Bu ay kaç gün çalışma kaydı var?", "Yeni iş kaydı oluştur"] },
  { id: "customers", label: "Cari & Müşteri", icon: Users, route: "/cari", summary: "Müşteri hesaplarını, tahsilatları ve güncel alacak bakiyelerini görün.", prompts: ["Toplam alacağım ne kadar?", "En yüksek bakiyesi olan carileri listele", "Son eklenen müşteriler", "Cari hesapları aç"] },
  { id: "finance", label: "Kasa & Giderler", icon: Wallet, route: "/rapor", summary: "Dönem gelir, tahsilat ve giderlerini aynı görünümde karşılaştırın.", prompts: ["Bu ay toplam giderim ne kadar?", "Bu ay gelir gider özetimi göster", "Son kasa hareketlerini özetle", "Rapor sayfasını aç"] },
  { id: "debt", label: "Borç & Taksit", icon: Landmark, route: "/borc", summary: "Cari hareketlerden kalan alacakları ve ödeme bekleyen hesapları çıkarın.", prompts: ["En yüksek alacağı olan carileri listele", "Toplam açık alacağımı hesapla", "Borç durumumu özetle", "Borç sayfasını aç"] },
  { id: "equipment", label: "Ekipman & Bakım", icon: Wrench, route: "/ekipman", summary: "Makine envanterini ve bakım saati yaklaşan ekipmanları kontrol edin.", prompts: ["Bakımı yaklaşan makineleri kontrol et", "Kaç ekipmanım var?", "Bakım durumu özetini göster", "Ekipman sayfasını aç"] },
  { id: "attendance", label: "Puantaj & Randevu", icon: CalendarDays, route: "/puantaj", summary: "Puantaj kayıtlarını ve yaklaşan randevuları tek noktadan inceleyin.", prompts: ["Bugünkü randevularımı göster", "Bu hafta kaç puantaj kaydı var?", "Yaklaşan randevuları özetle", "Puantaj sayfasını aç"] },
];

const normalize = (value: string) => value.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("ı", "i");
const monthPrefix = todayISO().slice(0, 7);
const currentTab = (scope: Scope) => TABS.find((tab) => tab.id === scope) ?? TABS[0]!;
const readGeminiConsent = (userId?: string) => { try { return Boolean(userId && typeof window !== "undefined" && localStorage.getItem(`app_ai_gemini_gdpr_${userId}`) === "granted"); } catch { return false; } };

function classify(question: string): Scope {
  const q = normalize(question);
  if (/makine|ekipman|bakim/.test(q)) return "equipment";
  if (/puantaj|randevu|takvim/.test(q)) return "attendance";
  if (/borc|taksit|alacak|bakiye|cari|musteri|tahsilat/.test(q)) return /borc|taksit|alacak/.test(q) ? "debt" : "customers";
  if (/gider|kasa|gelir|kar|finans|harcama|rapor/.test(q)) return "finance";
  return "work";
}

function replyFor(scope: Scope, question: string, data: {
  jobs: WorkRecord[]; payroll: WorkRecord[]; equipment: WorkRecord[]; maintenance: WorkRecord[]; attendance: WorkRecord[]; appointments: WorkRecord[];
  customers: ReturnType<typeof useCustomers>["data"]; transactions: ReturnType<typeof useTransactions>["data"]; expenses: ReturnType<typeof useExpenses>["data"];
}): ChatMessage["action"] extends never ? never : { text: string; action?: ChatMessage["action"] } {
  const q = normalize(question);
  const action = (label: string, route: string, event?: string): { action: ChatMessage["action"] } => ({ action: { label, route, ...(event ? { event } : {}) } });
  if (/yeni is|is kaydi olustur|is ekle/.test(q)) {
    const draft = parseVoiceJob(question, data.customers ?? []);
    const details = [draft.customer?.name ? `müşteri ${draft.customer.name}` : "müşteri seçilmedi", draft.plannedHours ? `${draft.plannedHours} saat` : "süre belirtilmedi", draft.price ? formatTL(draft.price) : "ücret belirtilmedi"].join(" · ");
    return { text: `İş formunu açıyorum. Komuttan okuyabildiğim bilgiler: “${draft.title}” · ${details}. Bu taslak henüz kaydedilmedi; formda kontrol edip tamamlayın.`, ...action("Yeni iş formunu aç", "/isler", "saha-request-job-form") };
  }
  if (/cari hesaplari ac|musteri ekle/.test(q)) return { text: "Müşteri ve cari işlemleri için ilgili bölümü açıyorum.", ...action("Cari bölümünü aç", "/cari") };
  if (/gider ekle/.test(q)) return { text: "Gider kaydı için gider formunu açıyorum.", ...action("Giderlere git", "/giderler") };
  if (/sayfasini ac|sayfasina git|rapor sayfasini/.test(q)) return { text: `${currentTab(scope).label} bölümünü açıyorum.`, ...action(`${currentTab(scope).label} bölümünü aç`, currentTab(scope).route) };
  const money = (value: number) => formatTL(Number.isFinite(value) ? value : 0);
  if (scope === "work") {
    if (/tahmin|gelecek 30|gelecek ay/.test(q)) {
      const forecast = forecastRevenueNext30Days(data.jobs);
      return { text: forecast.sampleJobs < 3 ? `Güvenilir bir tahmin için yeterli geçmiş iş verisi yok (${forecast.sampleJobs} tamamlanmış iş). Yeni kayıtlar geldikçe tahmin anlamlı hale gelir.` : `Son 30 gün için tahmini iş hacmi ${money(forecast.amount)} (yaklaşık ${money(forecast.low)}–${money(forecast.high)} aralığı). Hesaplamada ${forecast.sampleJobs} tamamlanmış geçmiş iş kullanıldı; bu bir garanti değil, geçmişe dayalı tahmindir.` };
    }
    const monthRows = data.payroll.filter((row) => String(row.payload.date ?? row.created_at).startsWith(monthPrefix));
    const earned = monthRows.reduce((sum, row) => sum + payrollEntryAmount(row.payload), 0);
    const openJobs = data.jobs.filter((row) => !["Tamamlandı", "İptal"].includes(String(row.payload.status ?? "")));
    const todayJobs = data.jobs.filter((row) => String(row.payload.date ?? "") === todayISO());
    return { text: /bugun/.test(q) ? `Bugün için ${todayJobs.length} iş kaydı buldum.` : /kac gun|gun calisma/.test(q) ? `Bu ay ${monthRows.reduce((sum, row) => sum + Number(row.payload.days ?? 1), 0)} günlük çalışma kaydı var.` : `Bu ay kaydedilen yevmiye toplamı ${money(earned)}. Açık iş sayısı ${openJobs.length}. Veriler mevcut kayıtlarınıza dayanıyor.` };
  }
  if (scope === "customers" || scope === "debt") {
    const customers = data.customers ?? [];
    const tx = data.transactions ?? [];
    const balances = customers.map((customer) => ({ customer, balance: tx.filter((row) => row.customer_id === customer.id).reduce((sum, row) => sum + (row.kind === "debt" ? row.amount : -row.amount), 0) })).filter((row) => row.balance > 0).sort((a, b) => b.balance - a.balance);
    return { text: `Açık toplam alacak ${money(balances.reduce((sum, row) => sum + row.balance, 0))}. ${balances.length} müşteride bakiye görünüyor.${balances.length ? ` En yüksek bakiye: ${balances.slice(0, 3).map((row) => `${row.customer.name} (${money(row.balance)})`).join(", ")}.` : ""}` };
  }
  if (scope === "finance") {
    const transactions = data.transactions ?? [];
    const expenses = data.expenses ?? [];
    const monthTx = transactions.filter((row) => row.occurred_on.startsWith(monthPrefix));
    const monthExpenses = expenses.filter((row) => row.occurred_on.startsWith(monthPrefix));
    const incoming = monthTx.filter((row) => row.kind === "debt").reduce((sum, row) => sum + row.amount, 0);
    const collected = monthTx.filter((row) => row.kind === "payment").reduce((sum, row) => sum + row.amount, 0);
    const spent = monthExpenses.reduce((sum, row) => sum + row.amount, 0);
    return { text: `Bu ay ${money(incoming)} tutarında iş/cari kaydı, ${money(collected)} tahsilat ve ${money(spent)} gider var. Tahsilat eksi gider: ${money(collected - spent)}. Bu rakamlar kayıtlı hareketlerin toplamıdır.` };
  }
  if (scope === "equipment") {
    const list = data.equipment.map((row) => ({ row, status: maintenanceStatus(row.payload) })).filter((item) => item.status.level === "warn" || item.status.level === "over");
    return { text: `${data.equipment.length} ekipman kaydı var. ${list.length} ekipmanda bakım zamanı yaklaşmış veya geçmiş görünüyor.${list.length ? ` Kontrol edilmesi gerekenler: ${list.slice(0, 5).map((item) => String(item.row.payload.name ?? "Adsız ekipman")).join(", ")}.` : ""}` };
  }
  const upcoming = data.appointments.filter((row) => String(row.payload.date ?? "") >= todayISO()).sort((a, b) => String(a.payload.date).localeCompare(String(b.payload.date)));
  return { text: `Bu hafta ${data.attendance.filter((row) => String(row.payload.date ?? "").slice(0, 10) >= todayISO()).length} puantaj kaydı var. ${upcoming.length} yaklaşan randevu kaydı buldum.${upcoming.length ? ` İlk randevu: ${String(upcoming[0]!.payload.date)}${upcoming[0]!.payload.title ? ` · ${String(upcoming[0]!.payload.title)}` : ""}.` : ""}` };
}

function metricsFor(scope: Scope, data: {
  jobs: WorkRecord[]; payroll: WorkRecord[]; equipment: WorkRecord[]; attendance: WorkRecord[]; appointments: WorkRecord[];
  customers: ReturnType<typeof useCustomers>["data"]; transactions: ReturnType<typeof useTransactions>["data"]; expenses: ReturnType<typeof useExpenses>["data"];
}): Record<string, number> {
  const transactions = data.transactions ?? [];
  const expenses = data.expenses ?? [];
  const monthTransactions = transactions.filter((row) => row.occurred_on.startsWith(monthPrefix));
  const monthExpenses = expenses.filter((row) => row.occurred_on.startsWith(monthPrefix));
  const receivables = (data.customers ?? []).reduce((total, customer) => total + transactions.filter((row) => row.customer_id === customer.id).reduce((balance, row) => balance + (row.kind === "debt" ? row.amount : -row.amount), 0), 0);
  if (scope === "work") return { jobsOpen: data.jobs.filter((row) => !["Tamamlandı", "İptal"].includes(String(row.payload.status ?? ""))).length, payrollMonth: data.payroll.filter((row) => String(row.payload.date ?? row.created_at).startsWith(monthPrefix)).reduce((sum, row) => sum + payrollEntryAmount(row.payload), 0) };
  if (scope === "customers" || scope === "debt") return { customers: data.customers?.length ?? 0, receivables: Math.max(0, receivables) };
  if (scope === "finance") return { expensesMonth: monthExpenses.reduce((sum, row) => sum + row.amount, 0), collectedMonth: monthTransactions.filter((row) => row.kind === "payment").reduce((sum, row) => sum + row.amount, 0) };
  if (scope === "equipment") return { equipment: data.equipment.length, maintenanceAlerts: data.equipment.filter((row) => ["warn", "over"].includes(maintenanceStatus(row.payload).level)).length };
  return { attendanceWeek: data.attendance.filter((row) => String(row.payload.date ?? "").slice(0, 10) >= todayISO()).length, upcomingAppointments: data.appointments.filter((row) => String(row.payload.date ?? "") >= todayISO()).length };
}

export function AiOrbitalHub() {
  const me = useMe();
  const business = useBusinessProfile();
  const members = useMembers();
  const [scope, setScope] = useState<Scope>("work");
  const [orbitFocused, setOrbitFocused] = useState(false);
  const [geminiConsent, setGeminiConsent] = useState(false);
  const [geminiMode, setGeminiMode] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: 1, role: "assistant", text: "Merhaba. İş, cari ve finans kayıtlarını uygulama içinden analiz edebilirim. Bir örnek komut seçin veya sorunuzu yazın." }]);
  const [listening, setListening] = useState(false);
  const [payrollDraft, setPayrollDraft] = useState<{ memberId: string; memberName: string; amount: number } | null>(null);
  const [workplaceId, setWorkplaceId] = useState("");
  const messageEnd = useRef<HTMLDivElement>(null);
  const composerInput = useRef<HTMLInputElement>(null);
  const pendingMode = useRef<"local" | "gemini">("local");
  const startedRequest = useRef<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const savePayroll = useSaveRecord("payroll");
  const jobs = useRecords("job", scope === "work" || scope === "attendance");
  const payroll = useRecords("payroll", scope === "work");
  const workplaces = useRecords("workplace", Boolean(payrollDraft));
  const equipment = useRecords("equipment", scope === "equipment");
  const maintenance = useRecords("maintenance", scope === "equipment");
  const attendance = useRecords("attendance", scope === "attendance");
  const appointments = useRecords("appointment", scope === "attendance");
  const customers = useCustomers();
  const transactions = useTransactions(scope === "customers" || scope === "debt" || scope === "finance");
  const expenses = useExpenses(scope === "finance");
  const activeTab = currentTab(scope);
  const isPending = useMemo(() => {
    if (!pending) return false;
    if (scope === "work") return jobs.isLoading || payroll.isLoading;
    if (scope === "customers" || scope === "debt") return customers.isLoading || transactions.isLoading;
    if (scope === "finance") return transactions.isLoading || expenses.isLoading;
    if (scope === "equipment") return equipment.isLoading || maintenance.isLoading;
    return attendance.isLoading || appointments.isLoading || jobs.isLoading;
  }, [pending, scope, jobs.isLoading, payroll.isLoading, customers.isLoading, transactions.isLoading, expenses.isLoading, equipment.isLoading, maintenance.isLoading, attendance.isLoading, appointments.isLoading]);

  useEffect(() => { setGeminiConsent(readGeminiConsent(me.data?.id)); setGeminiMode(false); }, [me.data?.id]);
  useEffect(() => { messageEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, pending]);
  useEffect(() => {
    if (!pending || isPending) return;
    if (startedRequest.current === pending) return;
    const loadError = (scope === "work" && (jobs.isError || payroll.isError)) || ((scope === "customers" || scope === "debt") && (customers.isError || transactions.isError)) || (scope === "finance" && (transactions.isError || expenses.isError)) || (scope === "equipment" && (equipment.isError || maintenance.isError)) || (scope === "attendance" && (attendance.isError || appointments.isError || jobs.isError));
    if (loadError) {
      setMessages((current) => [...current, { id: Date.now(), role: "assistant", text: "Bu bölümün verileri şu anda yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin; hiçbir kayıt değiştirilmedi." }]);
      setPending(null); pendingMode.current = "local"; return;
    }
    const data = { jobs: jobs.data ?? [], payroll: payroll.data ?? [], equipment: equipment.data ?? [], maintenance: maintenance.data ?? [], attendance: attendance.data ?? [], appointments: appointments.data ?? [], customers: customers.data, transactions: transactions.data, expenses: expenses.data };
    if (pendingMode.current === "gemini") {
      startedRequest.current = pending;
      const question = pending;
      void supabase.functions.invoke("gemini-assistant", { body: { message: question, scope, context: metricsFor(scope, data) } }).then(({ data: result, error }) => {
        if (error || typeof result?.answer !== "string") throw error ?? new Error("empty_ai_response");
        setMessages((current) => [...current, { id: Date.now(), role: "assistant", text: result.answer.slice(0, 5000) }]);
      }).catch(() => {
        setMessages((current) => [...current, { id: Date.now(), role: "assistant", text: "Gemini şu anda hazır değil. Sunucuda GEMINI_API_KEY ve ücretli API veri koruma ayarı yapılandırılmalı; yerel analiz modu çalışmaya devam eder." }]);
      }).finally(() => { setPending(null); pendingMode.current = "local"; startedRequest.current = null; });
      return;
    }
    const answer = replyFor(scope, pending, data);
    setMessages((current) => [...current, { id: Date.now(), role: "assistant", text: answer.text, ...(answer.action ? { action: answer.action } : {}) }]);
    setPending(null);
  }, [pending, isPending, scope, jobs.data, jobs.isError, payroll.data, payroll.isError, equipment.data, equipment.isError, maintenance.data, maintenance.isError, attendance.data, attendance.isError, appointments.data, appointments.isError, customers.data, customers.isError, transactions.data, transactions.isError, expenses.data, expenses.isError]);

  function sendQuestion(raw: string) {
    const question = raw.trim();
    if (!question || pending) return;
    setDraft("");
    setMessages((current) => [...current, { id: Date.now(), role: "user", text: question }]);
    const questionScope = classify(question);
    setScope(questionScope);
    const amountMatch = question.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:₺|tl)(?![a-z])/i);
    const requestedPayroll = /yevmiye\s+(?:yaz|ekle)|yevmiye yaz|yevmiye ekle/i.test(question) && amountMatch;
    if (requestedPayroll) {
      const matched = members.find((member) => normalize(question).includes(normalize(member.username)));
      const amount = Number(amountMatch[1]!.replace(",", "."));
      if (!me.data?.canUsePayroll) {
        setMessages((current) => [...current, { id: Date.now() + 1, role: "assistant", text: "Yevmiye oluşturma yetkiniz yok. Bu isteği mevcut yetkili kullanıcıya iletin." }]);
      } else if (!matched || !Number.isFinite(amount) || amount <= 0) {
        setMessages((current) => [...current, { id: Date.now() + 1, role: "assistant", text: matched ? "Tutarı doğrulayamadım. Örneğin ‘Ahmet 2500 TL yevmiye yaz’ biçiminde deneyin." : "Çalışan adı uygulamadaki kullanıcı profilleriyle eşleşmedi. Adı profilde göründüğü şekilde yazın." }]);
      } else {
        setPayrollDraft({ memberId: matched.id, memberName: matched.username, amount });
        setWorkplaceId("");
        setMessages((current) => [...current, { id: Date.now() + 1, role: "assistant", text: "Bir yevmiye taslağı hazırladım. İşyeri ve tutarı kontrol edip onaylamadan hiçbir kayıt oluşturulmaz." }]);
      }
      return;
    }
    if (geminiMode) pendingMode.current = "gemini";
    else pendingMode.current = "local";
    setPending(question);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); sendQuestion(draft); }
  function beginVoice() {
    const speechWindow = window as Window & { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
    const Ctor = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Ctor) return;
    if (listening) { recognition.current?.stop(); return; }
    try {
      const instance = new Ctor();
      instance.lang = "tr-TR"; instance.continuous = false; instance.interimResults = false;
      instance.onresult = (event) => { const result = event.results[event.resultIndex]; const transcript = result?.[0]?.transcript; if (result?.isFinal && transcript) sendQuestion(transcript); };
      instance.onerror = () => setListening(false);
      instance.onend = () => setListening(false);
      recognition.current = instance; instance.start(); setListening(true);
    } catch { setListening(false); }
  }
  function confirmPayroll() {
    if (!payrollDraft || !workplaceId || savePayroll.isPending) return;
    const workplace = (workplaces.data ?? []).find((row) => row.id === workplaceId);
    if (!workplace) return;
    savePayroll.mutate({ owner_id: payrollDraft.memberId, payload: { date: todayISO(), days: 1, status: "Tam gün", multiplier: 1, rate: payrollDraft.amount, currency: String(workplace.payload.currency ?? "TRY"), workplace_id: workplace.id, workplace_name: String(workplace.payload.name ?? ""), notes: "Yapay Zeka Merkezi taslağı · kullanıcı onayı" } }, {
      onSuccess: () => { setMessages((current) => [...current, { id: Date.now(), role: "assistant", text: `${payrollDraft.memberName} için ${formatTL(payrollDraft.amount)} yevmiye kaydı onayınızla oluşturuldu.` }]); setPayrollDraft(null); },
    });
  }
  function toggleGemini() {
    if (geminiMode) { setGeminiMode(false); return; }
    if (geminiConsent) { setGeminiMode(true); return; }
    setConsentChecked(false); setConsentOpen(true);
  }
  function acceptGeminiConsent() {
    if (!consentChecked || !me.data?.id) return;
    setGeminiConsent(true); setGeminiMode(true); setConsentOpen(false);
    try { localStorage.setItem(`app_ai_gemini_gdpr_${me.data.id}`, "granted"); } catch { /* Consent remains active for this view. */ }
  }
  function revokeGeminiConsent() {
    setGeminiMode(false); setGeminiConsent(false); setConsentOpen(false); setConsentChecked(false);
    try { if (me.data?.id) localStorage.removeItem(`app_ai_gemini_gdpr_${me.data.id}`); } catch { /* No stored consent to remove. */ }
  }
  function goTo(route: string, event?: string) {
    window.dispatchEvent(new CustomEvent("saha-navigate", { detail: route }));
    if (event) window.setTimeout(() => window.dispatchEvent(new Event(event)), 80);
  }

  const hasSpeech = typeof window !== "undefined" && Boolean((window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition || (window as Window & { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition);
  const animationOff = typeof document !== "undefined" && document.documentElement.classList.contains("no-animations");
  const activeIndex = TABS.findIndex((tab) => tab.id === scope);
  const statusLabel = listening ? "DİNLİYOR" : pending ? "ANALİZ EDİYOR" : messages.length > 1 && messages.at(-1)?.role === "assistant" ? "TAMAMLANDI" : "HAZIR";

  return <div className="ai-hub-page app-page-enter mx-auto w-full max-w-6xl space-y-5 px-3 pb-8 sm:px-5">
    <header className="ai-hub-hero relative overflow-hidden rounded-[2rem] border border-primary/20 bg-gradient-to-br from-card via-card to-primary/10 p-5 sm:p-8">
      <div className="absolute -right-16 -top-24 size-64 rounded-full bg-primary/15 blur-3xl" aria-hidden="true" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl"><span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"><Sparkles className="size-3.5"/> YAPAY ZEKA MERKEZİ</span><h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-4xl">İşinize dair yanıtlar, <span className="text-primary">tek bir merkezde.</span></h1><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">İş, cari, kasa ve ekipman kayıtlarınızı anlayın; bir sonraki adımı güvenle seçin.</p></div>
        <div className="flex items-center gap-2 rounded-2xl border bg-background/70 px-3 py-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-emerald-500"/><span>Uygulama içi analiz<br/><strong className="text-foreground">Veriniz dış AI servisine gitmez</strong></span></div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 sm:max-w-xl sm:gap-3">
        {[{ icon: Activity, label: "Canlı kayıtlar", value: "Hesabınızdan" }, { icon: Gauge, label: "Yanıt tarzı", value: "Açıklanabilir" }, { icon: ShieldCheck, label: "İşlem güveni", value: "Onay sizde" }].map((item) => <div key={item.label} className="rounded-2xl border bg-background/60 p-3"><item.icon className="size-4 text-primary"/><p className="mt-2 text-[10px] text-muted-foreground sm:text-xs">{item.label}</p><p className="text-xs font-semibold sm:text-sm">{item.value}</p></div>)}
      </div>
    </header>

    <section className="grid gap-4 lg:grid-cols-[minmax(320px,0.9fr)_minmax(0,1.1fr)]" aria-label="Yapay zeka modülleri">
      <div className="ai-orbit-panel relative overflow-hidden rounded-[2rem] border bg-card p-4 sm:p-6">
        <div className="flex items-center justify-between"><div><p className="text-sm font-semibold">Merkezi asistan</p><p className="text-xs text-muted-foreground">Bir alan seçin, birlikte inceleyelim</p></div><span className="flex items-center gap-1.5 text-[11px] text-emerald-600"><span className={`size-2 rounded-full bg-emerald-500 ${statusLabel === "DİNLİYOR" || statusLabel === "ANALİZ EDİYOR" ? "animate-pulse" : ""}`}/> {statusLabel}</span></div>
        <div className={`ai-orbit-stage relative mx-auto mt-3 aspect-square w-full max-w-[370px] ${animationOff ? "is-static" : ""} ${orbitFocused ? "is-focused" : ""}`}>
          <div className="ai-orbit-glow absolute inset-[14%] rounded-full" aria-hidden="true"/><div className="ai-orbit-track absolute inset-[7%] rounded-full border border-primary/20" aria-hidden="true"/><div className="ai-orbit-track ai-orbit-track-inner absolute inset-[20%] rounded-full border border-dashed border-primary/15" aria-hidden="true"/>
          <div className="ai-orbit-satellite absolute inset-0" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((index) => <span key={index} className="ai-orbit-dot" style={{ "--dot-angle": `${index * 60}deg` } as CSSProperties}/>)}</div>
          <button type="button" aria-label={hasSpeech ? "Asistanı dinlemeye başlat" : "Asistan mesaj alanına git"} title={hasSpeech ? "Dokun ve konuş" : "Mesaj yaz"} onClick={() => hasSpeech ? beginVoice() : composerInput.current?.focus()} className="ai-orbit-core absolute left-1/2 top-1/2 z-10 flex size-[28%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-primary/40 bg-background text-center shadow-[0_0_45px_hsl(var(--primary)/.2)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><div className="ai-core-ring absolute inset-1 rounded-full border border-primary/30"/><div className="relative rounded-2xl bg-primary/10 p-2.5 text-primary"><Cpu className="size-7"/></div><span className="relative mt-1 text-[9px] font-bold tracking-[.18em]">{listening ? "DİNLİYOR" : statusLabel === "ANALİZ EDİYOR" ? "ANALİZ" : "ASİSTAN"}</span></button>
          <div className="ai-orbit-nodes absolute inset-0">
            <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100" aria-hidden="true"><line x1="50" y1="50" x2={50 + 39 * Math.cos((activeIndex * 60 - 90) * Math.PI / 180)} y2={50 + 39 * Math.sin((activeIndex * 60 - 90) * Math.PI / 180)} className="ai-orbit-link"/></svg>
            {TABS.map((tab, index) => { const angle = index * 60 - 90; const x = 50 + 39 * Math.cos(angle * Math.PI / 180); const y = 50 + 39 * Math.sin(angle * Math.PI / 180); const selected = tab.id === scope; return <button key={tab.id} type="button" onClick={() => { setScope(tab.id); setPending(null); setOrbitFocused(true); }} aria-pressed={selected} className={`ai-orbit-node absolute z-20 flex min-h-[58px] min-w-[74px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-1.5 text-center ${selected ? "is-active border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/25" : "border-border/80 bg-background/95 text-muted-foreground hover:border-primary/50 hover:text-foreground"}`} style={{ left: `${x}%`, top: `${y}%`, "--node-delay": `${index * -0.55}s` } as CSSProperties}><tab.icon className="size-4"/><span className="max-w-[78px] text-[9px] font-semibold leading-tight">{tab.label}</span></button>; })}
          </div>
        </div>
        <div className="mt-1 rounded-2xl bg-muted/45 p-3 text-xs leading-5 text-muted-foreground"><strong className="text-foreground">{activeTab.label}:</strong> {activeTab.summary}</div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="rounded-[2rem] border bg-card p-4 sm:p-5"><div className="flex items-center gap-2"><div className="rounded-xl bg-primary/10 p-2 text-primary"><Sparkles className="size-4"/></div><div><h2 className="text-sm font-semibold">Bu alanda neler yapabilirsiniz?</h2><p className="text-xs text-muted-foreground">{activeTab.label} için hazır komutlar</p></div></div><div className="mt-3 grid gap-2 sm:grid-cols-2">{activeTab.prompts.map((prompt) => <button type="button" key={prompt} onClick={() => sendQuestion(prompt)} disabled={Boolean(pending)} className="group flex min-h-11 items-center justify-between gap-2 rounded-xl border bg-background px-3 py-2 text-left text-xs transition-colors hover:border-primary/40 hover:bg-primary/5 disabled:opacity-50"><span>{prompt}</span><ChevronRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"/></button>)}</div><Button className="mt-3 w-full rounded-xl" variant="outline" onClick={() => goTo(activeTab.route)}><activeTab.icon className="mr-2 size-4"/> İlgili sayfaya git</Button></div>

        <div className="flex min-h-[430px] flex-1 flex-col overflow-hidden rounded-[2rem] border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"><div className="flex items-center gap-2"><div className="rounded-xl bg-primary p-2 text-primary-foreground"><Sparkles className="size-4"/></div><div><h2 className="text-sm font-semibold">Uygulama asistanı</h2><p className="text-[11px] text-muted-foreground">{geminiMode ? "Google Gemini · açık onaylı bulut sohbeti" : "Yerel analiz · hesabınızdaki kayıtlar"}</p></div></div><div className="flex items-center gap-2"><span className="flex items-center gap-1 text-[10px] text-muted-foreground"><ShieldCheck className="size-3.5 text-emerald-500"/> {geminiMode ? "Onaylı aktarım" : "Veri dışarı gönderilmez"}</span><Button type="button" size="sm" variant={geminiMode ? "default" : "outline"} className="h-8 rounded-lg text-xs" onClick={toggleGemini}><Cloud className="mr-1.5 size-3.5"/>{geminiMode ? "Gemini açık" : "Gemini modu"}</Button>{geminiConsent && <button type="button" onClick={revokeGeminiConsent} className="text-[10px] text-muted-foreground underline">Onayı kaldır</button>}</div></div>
          {consentOpen && <section className="border-b bg-primary/5 p-4" role="region" aria-labelledby="gemini-consent-title"><h3 id="gemini-consent-title" className="text-sm font-semibold">Google Gemini ile sohbeti aç</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Açıkça onay verdikten sonra mesajınız ve yalnızca kişi adı/iletişim bilgisi içermeyen sayısal özetler (ör. toplam alacak, dönem gideri, açık iş adedi) yanıt üretmek için Google Gemini API’ye gönderilir. Müşteri adları, telefon/e-posta, açıklama ve banka bilgileri aktarılmaz. Gemini modunda ses kaydı gönderilmez; sesli yazım yalnız yerel modda tarayıcı/cihaz konuşma tanımasıyla çalışır. Google’ın API koşulları geçerlidir; ücretli API kullanımı maliyet doğurabilir. Sunucu API anahtarı bu uygulamaya veya APK’ya yazılmaz. <a href="/gizlilik" className="font-medium text-primary underline">Gizlilik metni</a></p><label className="mt-3 flex cursor-pointer items-start gap-2 text-xs leading-5"><input type="checkbox" checked={consentChecked} onChange={(event) => setConsentChecked(event.target.checked)} className="mt-1 size-4 accent-primary"/><span>Mesajımın ve yukarıda açıklanan kişisizleştirilmiş sayısal özetin Google Gemini API’ye gönderilmesini anladım ve kabul ediyorum.</span></label><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" className="rounded-lg" disabled={!consentChecked || !me.data?.id} onClick={acceptGeminiConsent}>Onayla ve Gemini’yi aç</Button><Button size="sm" variant="ghost" className="rounded-lg" onClick={() => setConsentOpen(false)}>Şimdi değil</Button></div></section>}
          <div className="flex-1 space-y-3 overflow-y-auto p-3 sm:p-4" aria-live="polite" aria-relevant="additions text">{messages.map((message) => <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}><div className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${message.role === "user" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted/70"}`}><p>{message.text}</p>{message.action && <Button size="sm" variant="outline" className="mt-2 h-8 rounded-lg bg-background" onClick={() => goTo(message.action!.route, message.action!.event)}>{message.action.label}<ChevronRight className="ml-1 size-3.5"/></Button>}</div></div>)}{pending && <div className="flex"><div className="rounded-2xl bg-muted/70 px-4 py-3 text-xs text-muted-foreground"><span className="ai-thinking-dots"><i/><i/><i/></span> Kayıtlar inceleniyor…</div></div>}
            {payrollDraft && <div className="rounded-2xl border border-primary/30 bg-primary/5 p-3.5"><div className="flex items-start justify-between gap-2"><div><p className="flex items-center gap-2 text-sm font-semibold"><Banknote className="size-4 text-primary"/> Yevmiye taslağı</p><p className="mt-1 text-xs text-muted-foreground">{payrollDraft.memberName} · {formatTL(payrollDraft.amount)} · bugün</p></div><button aria-label="Taslağı iptal et" onClick={() => setPayrollDraft(null)} className="rounded-lg p-1 text-muted-foreground hover:bg-muted"><X className="size-4"/></button></div><label className="mt-3 block text-xs font-medium" htmlFor="ai-workplace">İşyeri / çalışma kategorisi</label><select id="ai-workplace" value={workplaceId} onChange={(event) => setWorkplaceId(event.target.value)} className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm"><option value="">İşyeri seçin</option>{(workplaces.data ?? []).map((workplace) => <option key={workplace.id} value={workplace.id}>{String(workplace.payload.name ?? "İşyeri")}</option>)}</select><p className="mt-2 text-[11px] text-muted-foreground">Kayıt ancak aşağıdaki onaydan sonra bugünün tarihine eklenir.</p><Button className="mt-3 w-full rounded-xl" disabled={!workplaceId || savePayroll.isPending || workplaces.isLoading} onClick={confirmPayroll}>{savePayroll.isPending ? "Kaydediliyor…" : <><Check className="mr-2 size-4"/> Onayla ve kaydet</>}</Button></div>}
            <div ref={messageEnd}/>
          </div>
          <form onSubmit={handleSubmit} className="flex items-end gap-2 border-t p-3"><Input ref={composerInput} value={draft} onChange={(event) => setDraft(event.target.value)} disabled={Boolean(pending)} placeholder="Örn. Bu ayki giderimi özetle…" aria-label="Asistana mesaj yaz" className="min-h-11 rounded-xl"/><Button type="button" variant="outline" size="icon" onClick={beginVoice} disabled={!hasSpeech || geminiMode} title={geminiMode ? "Gemini modu metinle çalışır; gizlilik onayı gerektiren mikrofon aktarımı kapalı" : hasSpeech ? (listening ? "Dinlemeyi durdur" : "Sesli sor") : "Bu cihazda sesli tanıma kullanılamıyor"} aria-label={listening ? "Dinlemeyi durdur" : "Sesli soru"} className={`size-11 shrink-0 rounded-xl ${listening ? "animate-pulse border-primary text-primary" : ""}`}>{hasSpeech ? listening ? <MicOff className="size-4"/> : <Mic className="size-4"/> : <Headphones className="size-4 opacity-50"/>}</Button><Button type="submit" size="icon" disabled={!draft.trim() || Boolean(pending)} aria-label="Mesajı gönder" className="size-11 shrink-0 rounded-xl"><Send className="size-4"/></Button></form>
        </div>
      </div>
    </section>
    <p className="flex items-start gap-2 px-1 text-[11px] leading-5 text-muted-foreground"><CircleHelp className="mt-0.5 size-3.5 shrink-0"/> Bu sürüm dış bir üretken AI modeline bağlı değildir; yanıtlar kayıtlı verilerden hesaplanan kurallı özetlerdir. Finansal kayıtlar taslak olarak gösterilir ve kullanıcı onayı olmadan yazılmaz.</p>
  </div>;
}
