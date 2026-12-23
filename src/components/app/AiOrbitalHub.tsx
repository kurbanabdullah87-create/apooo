import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Activity, Banknote, BriefcaseBusiness, CalendarDays, Check, ChevronRight, CircleHelp, Gauge, Headphones, Landmark, Mic, MicOff, Send, ShieldCheck, Sparkles, Users, Wallet, Wrench, X, Cloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { confirmPermissionPrimer } from "@/components/app/PermissionPrimer";
import { useMe } from "@/hooks/use-me";
import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { formatTL, todayISO } from "@/lib/finance";
import { useMembers } from "@/lib/job-fields";
import { maintenanceStatus, payrollEntryAmount, useRecords, useSaveRecord, type WorkRecord } from "@/lib/work";
import { parseVoiceJob } from "@/lib/voice-job";
import { forecastRevenueNext30Days } from "@/lib/revenue-forecast";
import { supabase } from "@/integrations/supabase/client";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { jobDraft, isJobRequest, servicePriority } from "@/core/assistant";
import { ReplyTools } from "@/core/ReplyTools";
import { toast } from "sonner";
import { classifyCommand, completionReport, normalizeCommand, similarJobEstimate, type AssistantScope } from "@/lib/assistant-planning";
import { AssistantOrbit } from "@/components/app/AssistantOrbit";
import { AssistantAnswer, AssistantSpectrum, AssistantSteps, DraftPreview, ReadAnswer, WorkflowChecklist, useKeyboardInset } from "@/components/app/AssistantActivity";
import { AssistantPhotoTools } from "@/components/app/AssistantPhotoTools";
import { WorkflowBuilder } from "@/components/app/WorkflowBuilder";
import { AssistantRoutines } from "@/components/app/AssistantRoutines";
import { complaintFlags, costImpact, notificationTime, repairDecision, repeatedLocations, seasonalCounts, similarNames, symptomChecklist, taskLines, warrantyFields } from "@/lib/assistant-routines";
import { cashStress, contractGaps, duplicateAmounts, historyEstimate, materialSuggestions, messageDraft, priorityJobs, searchNotes } from "@/lib/assistant-insights";
import { availableSlot, checklistForWork, materialDeviation, quoteScenarios, summarizeNote, translatedTemplate } from "@/lib/assistant-utilities";
import { jobWindow } from "@/lib/work";
import "./assistant-orbit.css";

type Scope = AssistantScope;
type HubTab = { id: Scope; label: string; icon: typeof BriefcaseBusiness; route: string; summary: string; prompts: string[] };
type ChatMessage = { id: number; role: "user" | "assistant"; text: string; scope?: Scope; source?: "local" | "estimate" | "cloud"; action?: { label: string; route: string; event?: string; draft?: ReturnType<typeof jobDraft> } };
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start(): void; stop(): void };
type RecognitionCtor = new () => Recognition;

const TABS: HubTab[] = [
  { id: "work", label: "Yevmiye & İşler", icon: BriefcaseBusiness, route: "/yevmiye", summary: "İş yoğunluğunu, çalışma kayıtlarını ve yevmiye toplamlarını birlikte inceleyin.", prompts: ["Bu ayki toplam yevmiyeyi özetle", "Açık işlerimi göster", "Bu ay kaç gün çalışma kaydı var?", "Yeni iş kaydı oluştur"] },
  { id: "customers", label: "Cari & Müşteri", icon: Users, route: "/cari", summary: "Müşteri hesaplarını, tahsilatları ve güncel alacak bakiyelerini görün.", prompts: ["Toplam alacağım ne kadar?", "En yüksek bakiyesi olan carileri listele", "Son eklenen müşteriler", "Cari hesapları aç"] },
  { id: "finance", label: "Kasa & Para Akışı", icon: Wallet, route: "/rapor", summary: "Dönem gelir, tahsilat ve giderlerini aynı görünümde karşılaştırın.", prompts: ["Bu ay toplam giderim ne kadar?", "Bu ay gelir gider özetimi göster", "Son kasa hareketlerini özetle", "Rapor sayfasını aç"] },
  { id: "debt", label: "Borç & Taksit", icon: Landmark, route: "/borc", summary: "Cari hareketlerden kalan alacakları ve ödeme bekleyen hesapları çıkarın.", prompts: ["En yüksek alacağı olan carileri listele", "Toplam açık alacağımı hesapla", "Borç durumumu özetle", "Borç sayfasını aç"] },
  { id: "equipment", label: "Ekipman & Bakım", icon: Wrench, route: "/ekipman", summary: "Makine envanterini ve bakım saati yaklaşan ekipmanları kontrol edin.", prompts: ["Bakımı yaklaşan makineleri kontrol et", "Kaç ekipmanım var?", "Bakım durumu özetini göster", "Ekipman sayfasını aç"] },
  { id: "attendance", label: "Puantaj & Randevu", icon: CalendarDays, route: "/puantaj", summary: "Puantaj kayıtlarını ve yaklaşan randevuları tek noktadan inceleyin.", prompts: ["Bugünkü randevularımı göster", "Bu hafta kaç puantaj kaydı var?", "Yaklaşan randevuları özetle", "Puantaj sayfasını aç"] },
];

const normalize = normalizeCommand;
const monthPrefix = todayISO().slice(0, 7);
const currentTab = (scope: Scope) => TABS.find((tab) => tab.id === scope) ?? TABS[0]!;


function classify(question: string): Scope {
  return classifyCommand(question);
}

function replyFor(scope: Scope, question: string, data: {
  jobs: WorkRecord[]; payroll: WorkRecord[]; equipment: WorkRecord[]; maintenance: WorkRecord[]; attendance: WorkRecord[]; appointments: WorkRecord[];
  customers: ReturnType<typeof useCustomers>["data"]; transactions: ReturnType<typeof useTransactions>["data"]; expenses: ReturnType<typeof useExpenses>["data"];
}): ChatMessage["action"] extends never ? never : { text: string; action?: ChatMessage["action"] } {
  const q = normalize(question);
  const action = (label: string, route: string, event?: string): { action: ChatMessage["action"] } => ({ action: { label, route, ...(event ? { event } : {}) } });
  const jobs = data.jobs.map(({ payload }) => payload).filter(p=>!p.archived);
  if (/ariza risk|bakim riski/.test(q)) {
    const scores=data.equipment.flatMap(r=>{
      const status=maintenanceStatus(r.payload);
      const count=data.maintenance.filter(m=>m.payload.equipment_id===r.id&&/ariza|onarim|tamir/.test(normalize(Object.values(m.payload).join(" ")))).length;
      return status.interval>0?[{name:String(r.payload.name??"Ekipman"),count,score:servicePriority(status.ratio,count)??0}]:[];
    }).sort((a,b)=>b.score-a.score);
    return {text:scores.length?"Bakım önceliği (arıza olasılığı değildir). Bakım aralığının kullanılan kısmı 80, her kayıtlı onarım 5 puan, en fazla 100.\n"+scores.slice(0,10).map(s=>s.name+" · "+s.score+"/100 · "+s.count+" onarım").join("\n"):"Önce ekipmanın saat bazlı bakım aralığını girin."};
  }
  if (/semptom|belirti kontrol/.test(q)) return { text: `Kontrol listesi\n${symptomChecklist(question).map((item) => `• ${item}`).join("\n")}` };
  if (/bildirim erteleme/.test(q)) {
    const time = notificationTime(new Date(), 22, 8, /yogun|mesgul/.test(q));
    return { text: `22.00–08.00 sessiz saat ve yoğunlukta 30 dakika erteleme varsayımıyla önerilen zaman ${time?.toLocaleString("tr-TR") ?? "hesaplanamadı"}.` };
  }
  if (/mevsimsel yogunluk/.test(q)) {
    const counts = seasonalCounts(jobs);
    return { text: `Kayıtların aylara göre dağılımı\n${counts.map((n, i) => `${i + 1}. ay · ${n}`).join("\n")}` };
  }
  if (/maliyet artisi|tarife etki/.test(q)) {
    const values = q.match(/\d+(?:[.,]\d+)?/g)?.map((n) => Number(n.replace(",", "."))) ?? [];
    const impact = values.length >= 3 ? costImpact(values[0]!, values[1]!, values[2]!) : null;
    return { text: impact ? `Önce ${formatTL(impact.before)}, sonra ${formatTL(impact.after)}. Fark ${formatTL(impact.difference)}.` : "Miktar, birim maliyet ve artış yüzdesini sırasıyla yazın." };
  }
  if (/sikayet analizi|musteri sikayet/.test(q)) {
    const flags = complaintFlags(question);
    return { text: flags.length ? `Metindeki olası işaretler: ${flags.join(", ")}. Bağlamı ayrıca inceleyin.` : "Belirgin şikâyet anahtar sözcüğü bulunmadı." };
  }
  if (/gorev ayikla|gorev listesi:/.test(q)) {
    const tasks = taskLines(question.replace(/^.*?:/, ""));
    return { text: tasks.length ? `Görev taslağı\n${tasks.map((t) => `• ${t.title}${t.date ? ` · ${t.date}` : ""}`).join("\n")}` : "Görevleri metin olarak yazın." };
  }
  if (/tekrarlayan ariza/.test(q)) {
    const groups = repeatedLocations(jobs);
    return { text: groups.length ? `Aynı adres ve ekipmanla eşleşen ${groups.length} kayıt grubu var. ${groups.slice(0, 5).map((group) => String(group[0]?.address ?? group[0]?.equipment_id ?? "")).join(", ")}. Kayıtların arıza olup olmadığını doğrulayın.` : "Aynı adres ve ekipmanla eşleşen tekrar bulunmadı." };
  }
  if (/onarim.*yenileme/.test(q)) {
    const values = q.match(/\d+(?:[.,]\d+)?/g)?.map((n) => Number(n.replace(",", "."))) ?? [];
    const years = values.length >= 3 ? repairDecision(values[0]!, values[1]!, values[2]!) : null;
    return { text: years === null ? "Onarım bedeli, yenileme bedeli ve yıllık tasarrufu sırasıyla yazın." : `Yıllık tasarruf sabit kalırsa ek yenileme bedelinin basit geri dönüş süresi ${years.toFixed(1)} yıl. Diğer maliyetleri ayrıca değerlendirin.` };
  }
  if (/garanti.*(?:tarih|kapsam|ayikla)/.test(q)) {
    const fields = warrantyFields(question);
    return { text: `Tarihler: ${fields.dates.join(", ") || "Bulunamadı"}\nKapsam ifadeleri: ${fields.coverage.join(" · ") || "Bulunamadı"}` };
  }
  if (/mukerrer musteri|benzer musteri/.test(q)) {
    const groups = similarNames((data.customers ?? []).map((c) => c.name));
    return { text: groups.length ? `Yazımı eşleşen müşteri adları\n${groups.map((g) => g.join(" · ")).join("\n")}\nBirleştirmeden önce kayıtları inceleyin.` : "Aynı yazıma indirgenen müşteri adı bulunmadı." };
  }
  if (/haftalik brifing/.test(q)) {
    const ranked = priorityJobs(jobs, todayISO());
    return { text: `Haftalık operasyon özeti\nAçık iş: ${ranked.length}\nÖncelikli işler: ${ranked.slice(0, 5).map(({ row }) => String(row.title ?? "İş")).join(", ") || "Yok"}` };
  }
  if (/ozetle:|etiket cikar:/.test(q)) {
    const result = summarizeNote(question.replace(/^.*?:/, ""));
    return { text: `Özet: ${result.summary || "Metin yok"}\nEtiketler: ${result.tags.join(", ") || "Yok"}` };
  }
  if (/kkd|is oncesi kontrol listesi/.test(q)) return { text: `İş öncesi kontrol listesi\n${checklistForWork(question).map((item) => `• ${item}`).join("\n")}\nListeyi sahaya ve yetkili kişinin talimatlarına göre doğrulayın.` };
  if (/ekonomik.*premium|teklif senary/.test(q)) {
    const base = Number(q.match(/\d+(?:[.,]\d+)?/)?.[0]?.replace(",", "."));
    const scenarios = quoteScenarios(base);
    return { text: scenarios.length ? `Örnek teklif senaryoları\n${scenarios.map((s) => `${s.label} · ${formatTL(s.price)}`).join("\n")}\nFarklar baz fiyat üzerinden %−10 ve %+20 varsayımıyla hesaplandı.` : "Baz fiyatı yazın. Örnek: Teklif senaryosu 10000 TL." };
  }
  if (/bos takvim|bos saat/.test(q)) {
    const hours = Number(q.match(/(\d+(?:[.,]\d+)?)\s*saat/)?.[1]?.replace(",", ".") ?? 1);
    const start = new Date(); start.setHours(8, 0, 0, 0);
    const end = new Date(); end.setHours(18, 0, 0, 0);
    const slot = availableSlot(Math.max(Date.now(), start.getTime()), end.getTime(), hours * 3600000, [...jobs,...data.appointments.map(r=>r.payload)].filter(p=>p.status!=="İptal").flatMap((row) => { const window = jobWindow(row); return window ? [window] : []; }));
    return { text: slot ? `Bugün için olası boşluk ${new Date(slot[0]).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}–${new Date(slot[1]).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}. Takvimde doğrulayın.` : "Bugün 08.00–18.00 arasında bu süreye uygun boşluk bulunamadı." };
  }
  if (/malzeme sapma/.test(q)) {
    const nums = q.match(/\d+(?:[.,]\d+)?/g)?.map((n) => Number(n.replace(",", "."))) ?? [];
    const deviation = nums.length >= 2 ? materialDeviation(nums[0]!, nums[1]!) : null;
    return { text: deviation === null ? "Gerçekleşen ve beklenen miktarı sırasıyla yazın. Örnek: Malzeme sapma 12 10." : `Gerçekleşen miktarın beklenene göre sapması %${deviation.toFixed(1)}.` };
  }
  if (/mesaj.*(ingilizce|arapca)/.test(q)) {
    const kind = /gecik/.test(q) ? "delay" : /hatirlat/.test(q) ? "reminder" : "approval";
    return { text: translatedTemplate(kind, /arapca/.test(q) ? "ar" : "en") };
  }
  if (/mukerrer|cift islem/.test(q) && scope === "finance") {
    const duplicates = duplicateAmounts(data.expenses ?? []);
    return { text: duplicates.length ? `Aynı gün ve tutarda ${duplicates.length} gider grubu bulundu. ${duplicates.slice(0, 5).map((row) => `${row.date} · ${formatTL(row.amount)} · ${row.count} kayıt`).join("; ")}. Kayıtları kontrol edin.` : "Aynı gün ve tutarda yinelenen gider bulunmadı." };
  }
  if (/stres testi|nakit akis.*simulasyon/.test(q)) {
    const drop = Number(q.match(/%\s*(\d+)|(?:\d+)\s*%/)?.[1] ?? q.match(/(\d+)\s*%/)?.[1] ?? 30);
    const income = (data.transactions ?? []).filter((r) => r.kind === "payment" && r.occurred_on.startsWith(monthPrefix)).reduce((sum, r) => sum + r.amount, 0);
    const expenses = (data.expenses ?? []).filter((r) => r.occurred_on.startsWith(monthPrefix)).reduce((sum, r) => sum + r.amount, 0);
    const result = cashStress(income, expenses, drop);
    return { text: `Bu ayki tahsilat %${Math.min(100, drop)} azalır ve giderler sabit kalırsa tahsilat ${formatTL(result.income)}, net fark ${formatTL(result.net)} olur. Bu bir senaryodur.` };
  }
  if (/is oncelik/.test(q)) {
    const ranked = priorityJobs(jobs, todayISO()).slice(0, 5);
    return { text: ranked.length ? `Öncelik sırası\n${ranked.map(({ row, date }, i) => `${i + 1}. ${String(row.title ?? "İş")} · ${date || "Tarih yok"}`).join("\n")}` : "Açık iş bulunamadı." };
  }
  if (/malzeme listesi/.test(q)) {
    const items = materialSuggestions(question);
    return { text: items.length ? `Önerilen malzemeler\n${items.map((item) => `• ${item}`).join("\n")}\nMiktarları ve uygunluğu sahada doğrulayın.` : "Malzeme önerisi için iş türünü yazın. Örnek: Boya işi malzeme listesi." };
  }
  if (/is suresi|bakim periyodu/.test(q)) {
    const estimate = historyEstimate(jobs);
    return { text: `Tamamlanan ${estimate.samples} iş üzerinden ortanca süre ${estimate.hours === null ? "hesaplanamadı" : `${estimate.hours} saat`}. Kayıtlar arası ortanca süre ${estimate.interval === null ? "hesaplanamadı" : `${estimate.interval} gün`}. Belirli müşteri ve iş türü için kayıtları ayrıca kontrol edin.` };
  }
  if (/notlarda ara/.test(q)) {
    const found = searchNotes(question.replace(/notlarda ara/i, ""), jobs);
    return { text: found.length ? `Eşleşen iş notları\n${found.map((row) => `• ${String(row.title ?? "İş")} · ${String(row.notes ?? "").slice(0, 160)}`).join("\n")}` : "Eşleşen iş notu bulunamadı." };
  }
  if (/musteri mesaj|mesaj taslagi/.test(q)) {
    const kind = /gecik/.test(q) ? "delay" : /hatirlat/.test(q) ? "reminder" : "approval";
    return { text: messageDraft(kind, "") };
  }
  if (/sozlesme.*kontrol|sozlesme.*eksik/.test(q)) {
    const missing = contractGaps(question);
    return { text: `Metinde aranacak başlıklar: ${missing.length ? missing.join(", ") : "Fiyat, süre ve kapsam ifadeleri bulundu"}. Tam metni ve koşulları ayrıca inceleyin.` };
  }
  if (/tamamlama raporu|is raporu|rapor olustur/.test(q)) {
    const report = completionReport(question);
    return { text: report.notes.length && !/^(tamamlama raporu|is raporu|rapor olustur)\s*$/.test(q)
      ? `Tamamlama raporu taslağı\nYapılan işler: ${report.completed.join("; ") || "Belirtilmedi"}\nTakip: ${report.followUp.join("; ") || "Belirtilmedi"}\nNotlar: ${report.notes.join("; ")}\nTaslağı kontrol ederek ilgili iş kaydına ekleyin.`
      : "Rapor için yapılan işi ve kalan işleri yazın. Örnek: İş raporu: Kontrol tamamlandı. Parça değişimi gerekli." };
  }
  if (/benzer.*(?:fiyat|teklif)|(?:fiyat|teklif).*tahmin/.test(q)) {
    const title = q.replace(/benzer|islerden|isler|icin|fiyat|teklif|tahmin|araligi|hesapla/g, " ").trim();
    const estimate = similarJobEstimate(title, data.jobs.map(({ payload }) => ({ status: payload.status, title: payload.title, price: payload.price })));
    return { text: estimate ? `${estimate.count} benzer tamamlanmış işe göre fiyat aralığı ${formatTL(estimate.low)}–${formatTL(estimate.high)}. Bu geçmiş kayıtlara dayalı tahmindir.` : "Tahmin için en az üç benzer tamamlanmış ve fiyatı kayıtlı iş gerekli. İş türünü de yazarak yeniden deneyin." };
  }
  if (/randevu.*checklist|checklist.*malzeme/.test(q)) {
    return { text: "İş akışı taslağı\n1. İş ve randevu bilgilerini belirleyin.\n2. Kontrol listesini hazırlayın.\n3. Malzeme listesini doğrulayın.\n4. İş formunu kontrol edip kaydedin. Henüz kayıt oluşturulmadı.", ...action("İş formunu aç", "/isler", "saha-request-job-form") };
  }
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
    const list = data.equipment.map((row) => ({ row, status: maintenanceStatus(row.payload) })).filter((item) => item.status.level === "warn" || item.status.level === "over").sort((a, b) => b.status.ratio - a.status.ratio);
    return { text: `${data.equipment.length} ekipman kaydı var. ${list.length} ekipmanda bakım zamanı yaklaşmış veya geçmiş görünüyor.${list.length ? ` Bakım aralığına göre öncelik: ${list.slice(0, 5).map((item) => `${String(item.row.payload.name ?? "Adsız ekipman")} (%${Math.round(item.status.ratio * 100)})`).join(", ")}.` : ""}` };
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
  const me=useMe(), profile=useBusinessProfile();
  return <Chat key={me.data?.id+":"+(profile.activeProfileId??"team")}/>;
}
function Chat() {
  const keyboardInset = useKeyboardInset();
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update); window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  const me = useMe();

  const members = useMembers();
  const [scope, setScope] = useState<Scope>("work");
  const [promptUsage, setPromptUsage] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!me.data?.id) return;
    try { setPromptUsage(JSON.parse(localStorage.getItem("saha.prompt-usage:" + me.data.id) ?? "{}") as Record<string, number>); } catch { setPromptUsage({}); }
  }, [me.data?.id]);
  const [geminiConsent, setGeminiConsent] = useState(false);
  const [geminiMode, setGeminiMode] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [reportingId, setReportingId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState("Yanlış bilgi");
  const [reportNote, setReportNote] = useState("");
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
  const controller=useRef<AbortController|null>(null);
  const cache=useRef(new Map<string,string>());
  const [calls,countCalls]=useState(0);
  const [limit,setLimit]=useState(10);
  const [focusMode,focus]=useState(false);
  function cancel(){
    controller.current?.abort();controller.current=null;startedRequest.current=null;
    pendingMode.current="local";setPending(null);
  }
  useEffect(()=>()=>{controller.current?.abort();const speech=recognition.current;if(speech){speech.onresult=null;speech.onend=null;speech.onerror=null;speech.stop()}},[]);
  const savePayroll = useSaveRecord("payroll");
  const jobs = useRecords("job", scope === "work" || scope === "attendance");
  const payroll = useRecords("payroll", scope === "work");
  const workplaces = useRecords("workplace", Boolean(payrollDraft));
  const equipment = useRecords("equipment", scope === "equipment");
  const maintenance = useRecords("maintenance", scope === "equipment");
  const attendance = useRecords("attendance", scope === "attendance");
  const appointments = useRecords("appointment", scope === "attendance");
  // Load large customer/finance datasets only when that analysis scope is used.
  // The previous eager customer query ran on every AI visit and competed with
  // route rendering on accounts with long histories.
  const needsCustomer=!!pending&&isJobRequest(pending);
  const customers = useCustomers(needsCustomer || scope === "customers" || scope === "debt");
  const transactions = useTransactions(scope === "customers" || scope === "debt" || scope === "finance");
  const expenses = useExpenses(scope === "finance");
  const activeTab = currentTab(scope);
  const isPending = useMemo(() => {
    if (!pending) return false;
    if (scope === "work") return jobs.isLoading || payroll.isLoading || (needsCustomer && customers.isLoading);
    if (scope === "customers" || scope === "debt") return customers.isLoading || transactions.isLoading;
    if (scope === "finance") return transactions.isLoading || expenses.isLoading;
    if (scope === "equipment") return equipment.isLoading || maintenance.isLoading;
    return attendance.isLoading || appointments.isLoading || jobs.isLoading;
  }, [pending, scope, needsCustomer, jobs.isLoading, payroll.isLoading, customers.isLoading, transactions.isLoading, expenses.isLoading, equipment.isLoading, maintenance.isLoading, attendance.isLoading, appointments.isLoading]);

  useEffect(() => {
    setGeminiMode(false);
    setGeminiConsent(false);
    if (!me.data?.id) return;
    const userId = me.data.id;
    let active = true;
    void supabase.from("ai_consents").select("granted_at,revoked_at").eq("user_id", userId).maybeSingle().then(({ data }) => {
      if (!active) return;
      const granted = Boolean(data?.granted_at && !data.revoked_at);
      setGeminiConsent(granted);
      try { if (granted) localStorage.setItem(`app_ai_gemini_gdpr_${userId}`, "granted"); else localStorage.removeItem(`app_ai_gemini_gdpr_${userId}`); } catch { /* Cache is optional. */ }
    });
    return () => { active = false; };
  }, [me.data?.id]);
  useEffect(() => { messageEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, pending]);
  useEffect(() => {
    if (!pending || isPending) return;
    if (startedRequest.current === pending) return;
    const loadError = (scope === "work" && (jobs.isError || payroll.isError || (needsCustomer && customers.isError))) || ((scope === "customers" || scope === "debt") && (customers.isError || transactions.isError)) || (scope === "finance" && (transactions.isError || expenses.isError)) || (scope === "equipment" && (equipment.isError || maintenance.isError)) || (scope === "attendance" && (attendance.isError || appointments.isError || jobs.isError));
    if (loadError) {
      setMessages((current) => [...current, { id: Date.now(), role: "assistant", text: "Bu bölümün verileri şu anda yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin; hiçbir kayıt değiştirilmedi." }]);
      setPending(null); pendingMode.current = "local"; return;
    }
    const data = { jobs: jobs.data ?? [], payroll: payroll.data ?? [], equipment: equipment.data ?? [], maintenance: maintenance.data ?? [], attendance: attendance.data ?? [], appointments: appointments.data ?? [], customers: customers.data, transactions: transactions.data, expenses: expenses.data };
    if (pendingMode.current === "gemini") {
      const key=JSON.stringify([scope,metricsFor(scope,data)]);
      const known=cache.current.get(key);
      if(known){setMessages(current=>[...current,{id:Date.now()+1,role:"assistant",text:known,scope,source:"cloud"}]);setPending(null);return}
      startedRequest.current = pending;
      const request=new AbortController();controller.current=request;
      countCalls(n=>n+1);
      void supabase.functions.invoke("gemini-assistant", { signal:request.signal, body: { message: "Bu anonim sayısal özeti kısa ve anlaşılır biçimde açıkla.", scope, context: metricsFor(scope, data) } }).then(({ data: result, error }) => {
        if(request.signal.aborted)return;
        if (error || typeof result?.answer !== "string") throw error ?? new Error("empty_ai_response");
        cache.current.set(key,result.answer.slice(0,5000));
        setMessages((current) => [...current, { id: Date.now()+1, role: "assistant", text: result.answer.slice(0, 5000), scope, source: "cloud" }]);
      }).catch(async (cause: unknown) => {
        const context = cause && typeof cause === "object" && "context" in cause ? cause.context : null;
        let code = "provider_unavailable";
        if (context instanceof Response) {
          if (context.status === 404) code = "provider_not_found";
          if (context.status === 503) code = "provider_unavailable";
          try { code = String((await context.clone().json() as { error?: string }).error ?? code); } catch { /* Keep the generic provider code. */ }
        }
        if(request.signal.aborted)return;
        setGeminiMode(false);
        const text = code === "provider_not_found" ? "Gemini hizmeti bulunamadı; yerel mod açık." : code === "ai_not_configured" ? "Yapay zekâ şu an yapılandırılmamış; yerel mod açık." : code === "daily_limit" ? "Bugünlük AI hakkın doldu; yerel mod açık." : code === "rate_limited" ? "AI isteği çok sık gönderildi; biraz sonra yeniden deneyin. Yerel mod açık." : code === "consent_required" ? "Gemini izniniz etkin değil; yerel mod açık." : "Gemini şu anda kullanılamıyor; yerel mod açık.";
        setMessages((current) => [...current, { id: Date.now(), role: "assistant", scope, source:"local",text:text+"\n"+replyFor(scope,pending,data).text }]);
      }).finally(() => { if(request.signal.aborted)return;controller.current=null;setPending(null); pendingMode.current = "local"; startedRequest.current = null; });
      return;
    }
    const answer = replyFor(scope, pending, data);
    if(answer.action?.event==="saha-request-job-form") answer.action.draft=jobDraft(pending,data.customers??[],todayISO());
    setMessages((current) => [...current, { id: Date.now()+1, role: "assistant",scope, text: answer.text, source: /tahmin|fiyat araligi|stres testi/.test(normalize(pending)) ? "estimate" : "local", ...(answer.action ? { action: answer.action } : {}) }]);
    setPending(null);
  }, [pending, isPending, needsCustomer, scope, jobs.data, jobs.isError, payroll.data, payroll.isError, equipment.data, equipment.isError, maintenance.data, maintenance.isError, attendance.data, attendance.isError, appointments.data, appointments.isError, customers.data, customers.isError, transactions.data, transactions.isError, expenses.data, expenses.isError]);

  function sendQuestion(raw: string, localOnly = false) {
    const question = raw.trim().slice(0, 600);
    if (!question || pending) return;
    if (me.data?.id && TABS.some((tab) => tab.prompts.includes(question))) {
      const next = { ...promptUsage, [question]: (promptUsage[question] ?? 0) + 1 };
      setPromptUsage(next);
      try { localStorage.setItem("saha.prompt-usage:" + me.data.id, JSON.stringify(next)); } catch { /* optional local preference */ }
    }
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
    if (geminiMode && !localOnly && !isJobRequest(question) && online && calls<limit) pendingMode.current = "gemini";
    else pendingMode.current = "local";
    setPending(question);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); sendQuestion(draft); }
  function beginVoice() {
    const speechWindow = window as Window & { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
    const Ctor = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Ctor) return;
    if (listening) { recognition.current?.stop(); return; }
    if (!confirmPermissionPrimer("microphone")) return;
    try {
      const instance = new Ctor();
      instance.lang = "tr-TR"; instance.continuous = false; instance.interimResults = true;
      instance.onresult = (event) => { const result = event.results[event.resultIndex]; const transcript = result?.[0]?.transcript; if (transcript) setDraft(transcript); if (result?.isFinal && transcript) sendQuestion(transcript,true); };
      instance.onerror = () => { setListening(false); };
      instance.onend = () => { setListening(false); };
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
  async function acceptGeminiConsent() {
    if (!consentChecked || !me.data?.id) return;
    const { error } = await supabase.from("ai_consents").upsert({ user_id: me.data.id, granted_at: new Date().toISOString(), revoked_at: null });
    if (error) return;
    setGeminiConsent(true); setGeminiMode(true); setConsentOpen(false);
    try { localStorage.setItem(`app_ai_gemini_gdpr_${me.data.id}`, "granted"); } catch { /* Consent remains active for this view. */ }
  }
  async function revokeGeminiConsent() {
    cancel();cache.current.clear();setGeminiMode(false);
    if (me.data?.id) await supabase.from("ai_consents").upsert({ user_id: me.data.id, granted_at: null, revoked_at: new Date().toISOString() });
    setGeminiMode(false); setGeminiConsent(false); setConsentOpen(false); setConsentChecked(false);
    try { if (me.data?.id) localStorage.removeItem(`app_ai_gemini_gdpr_${me.data.id}`); } catch { /* No stored consent to remove. */ }
  }
  function goTo(route: string, event?: string, payload?:ReturnType<typeof jobDraft>) {
    if(payload){try{sessionStorage.setItem("saha.workflow-draft",JSON.stringify(payload));window.dispatchEvent(new Event("saha-request-job-form"));}catch{toast.error("Taslak aktarılamadı.")}return}
    window.dispatchEvent(new CustomEvent("saha-navigate", { detail: route }));
    if (event) window.setTimeout(() => window.dispatchEvent(new Event(event)), 80);
  }

  const hasSpeech = typeof window !== "undefined" && Boolean((window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition || (window as Window & { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition);
  const statusLabel = listening ? "DİNLİYOR" : pending ? "ANALİZ EDİYOR" : messages.length > 1 && messages.at(-1)?.role === "assistant" ? "TAMAMLANDI" : "HAZIR";

  return <div className="ai-hub-page app-page-enter mx-auto w-full max-w-6xl space-y-5 px-3 pb-8 sm:px-5">
    <header hidden={focusMode} className="ai-hub-hero relative overflow-hidden rounded-[2rem] border border-primary/20 bg-gradient-to-br from-card via-card to-primary/10 p-5 sm:p-8">
      <div className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-[radial-gradient(circle,hsl(var(--primary)/.12),transparent_68%)]" aria-hidden="true" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl"><span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"><Sparkles className="size-3.5"/> İŞLETME ASİSTANI</span><h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-4xl">Kayıtlarınızı <span className="text-primary">kolayca anlayın.</span></h1><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">İş, müşteri ve finans bilgilerinizi tek yerde inceleyin; işlemleri siz onaylayın.</p></div>
        <div className="flex items-center gap-2 rounded-2xl border bg-background/70 px-3 py-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-emerald-500"/><span>Uygulama içi analiz<br/><strong className="text-foreground">{geminiMode?"Gemini · yalnız sayısal özet":"Yerel yanıt modu"}</strong></span></div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 sm:max-w-xl sm:gap-3">
        {[{ icon: Activity, label: "Canlı kayıtlar", value: "Hesabınızdan" }, { icon: Gauge, label: "Yanıt tarzı", value: "Açıklanabilir" }, { icon: ShieldCheck, label: "İşlem güveni", value: "Onay sizde" }].map((item) => <div key={item.label} className="rounded-2xl border bg-background/60 p-3"><item.icon className="size-4 text-primary"/><p className="mt-2 text-[10px] text-muted-foreground sm:text-xs">{item.label}</p><p className="text-xs font-semibold sm:text-sm">{item.value}</p></div>)}
      </div>
    </header>

    <AssistantPhotoTools />
    <WorkflowBuilder />
    <AssistantRoutines userId={me.data?.id} online={online} run={(command) => sendQuestion(command, true)} />
    <section className="grid gap-4 lg:grid-cols-[minmax(320px,0.9fr)_minmax(0,1.1fr)]" aria-label="Yapay zeka modülleri">
      <div className="relative overflow-hidden rounded-[1.5rem] border bg-card p-4 sm:p-6">
        <div className="flex items-center justify-between"><div><p className="text-sm font-semibold">İnceleme alanı</p><p className="text-xs text-muted-foreground">Bir konu seçerek başlayın</p></div><span className="flex items-center gap-1.5 text-[11px] text-emerald-600"><span className={`ai-status-dot ${listening ? "is-listening" : pending ? "is-thinking" : "is-idle"}`} aria-hidden="true"/><span>{statusLabel}</span></span></div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 text-xs" aria-label="Asistan bağlamı">
          <span className="shrink-0 rounded-full border px-3 py-1">{activeTab.label}</span>
          <span className="shrink-0 rounded-full border px-3 py-1">{online ? "Çevrimiçi" : "Çevrimdışı"}</span>
          <span className="shrink-0 rounded-full border px-3 py-1">{scope === "work" ? jobs.data?.length ?? 0 : scope === "equipment" ? equipment.data?.length ?? 0 : scope === "attendance" ? appointments.data?.length ?? 0 : scope === "finance" ? expenses.data?.length ?? 0 : customers.data?.length ?? 0} kayıt</span>
        </div>
        <div className="flex flex-wrap items-center gap-2"><Button variant="outline" aria-pressed={focusMode} onClick={()=>focus(!focusMode)}>Odak</Button><Button variant="ghost" onClick={()=>{cancel();cache.current.clear();setMessages(m=>m.slice(0,1));setPayrollDraft(null);setDraft("");setReportNote("")}}>Yeni sohbet</Button>{pending&&<Button onClick={cancel}>Durdur</Button>}{geminiMode&&<label>Oturum istek sınırı · {calls} / <select disabled={!!pending} value={limit} onChange={e=>setLimit(Number(e.target.value))}>{[0,5,10,20].map(n=><option key={n}>{n}</option>)}</select>{calls>=limit&&" · Yerel"}</label>}</div>
        <AssistantOrbit tabs={TABS} selected={scope} busy={Boolean(pending)} listening={listening} onSelect={(id) => { cancel(); setScope(id); }} onCommand={sendQuestion} />
        <div className="mt-3 rounded-xl border border-dashed bg-muted/30 p-3 text-xs leading-5 text-muted-foreground"><strong className="text-foreground">{activeTab.label}.</strong> {activeTab.summary}</div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="rounded-[2rem] border bg-card p-4 sm:p-5"><div className="flex items-center gap-2"><div className="rounded-xl bg-primary/10 p-2 text-primary"><Sparkles className="size-4"/></div><div><h2 className="text-sm font-semibold">Bu alanda neler yapabilirsiniz?</h2><p className="text-xs text-muted-foreground">{activeTab.label} için hazır komutlar</p></div></div><div className="ai-prompt-list mt-3 flex gap-2 overflow-x-auto pb-2">{[...activeTab.prompts].sort((a, b) => (promptUsage[b] ?? 0) - (promptUsage[a] ?? 0)).map((prompt) => <button type="button" key={prompt} onClick={() => sendQuestion(prompt)} disabled={Boolean(pending)} className="ai-prompt-chip group flex min-h-11 min-w-[18rem] max-w-[82vw] shrink-0 items-center justify-between gap-2 rounded-xl border bg-background px-3 py-2 text-left text-xs transition-colors hover:border-primary/40 hover:bg-primary/5 disabled:opacity-50"><span>{prompt}</span><ChevronRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"/></button>)}</div><Button className="mt-3 w-full rounded-xl" variant="outline" onClick={() => goTo(activeTab.route)}><activeTab.icon className="mr-2 size-4"/> İlgili sayfaya git</Button></div>

        <div className="flex min-h-[430px] flex-1 flex-col overflow-hidden rounded-[2rem] border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"><div className="flex items-center gap-2"><div className="rounded-xl bg-primary p-2 text-primary-foreground"><Sparkles className="size-4"/></div><div><h2 className="text-sm font-semibold">Uygulama asistanı</h2><p className="text-[11px] text-muted-foreground">{geminiMode ? "Google Gemini · açık onaylı bulut sohbeti" : "Yerel analiz · hesabınızdaki kayıtlar"}</p></div></div><div className="flex items-center gap-2"><span className="flex items-center gap-1 text-[10px] text-muted-foreground"><ShieldCheck className="size-3.5 text-emerald-500"/> {geminiMode ? "Onaylı aktarım" : "Veri dışarı gönderilmez"}</span><Button type="button" size="sm" variant={geminiMode ? "default" : "outline"} className="h-8 rounded-lg text-xs" onClick={toggleGemini}><Cloud className="mr-1.5 size-3.5"/>{geminiMode ? "Gemini açık" : "Gemini modu"}</Button>{geminiConsent && <button type="button" onClick={revokeGeminiConsent} className="text-[10px] text-muted-foreground underline">Onayı kaldır</button>}</div></div>
          {consentOpen && <section className="border-b bg-primary/5 p-4" role="region" aria-labelledby="gemini-consent-title"><h3 id="gemini-consent-title" className="text-sm font-semibold">Google Gemini ile analizi aç</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Onay verirseniz yalnızca kişi adı, iletişim bilgisi veya serbest not içermeyen sayısal özet Google Gemini API’ye gönderilir. Yazdığınız soru ve sohbet geçmişi gönderilmez. Bu aktarım yanıt üretmek için Google’a yapılır; tercih istediğiniz zaman geri alınabilir. Gemini modunda ses kaydı gönderilmez. Google API koşulları geçerlidir ve kullanım maliyet doğurabilir. <Link to="/gizlilik" preload={false} className="font-medium text-primary underline">Gizlilik metni</Link></p><label className="mt-3 flex cursor-pointer items-start gap-2 text-xs leading-5"><input type="checkbox" checked={consentChecked} onChange={(event) => setConsentChecked(event.target.checked)} className="mt-1 size-4 accent-primary"/><span>Yalnızca anonim sayısal özetin Google Gemini API’ye gönderilmesini kabul ediyorum.</span></label><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" className="rounded-lg" disabled={!consentChecked || !me.data?.id} onClick={acceptGeminiConsent}>Onayla ve Gemini’yi aç</Button><Button size="sm" variant="ghost" className="rounded-lg" onClick={() => setConsentOpen(false)}>Şimdi değil</Button></div></section>}
          <div className="flex-1 space-y-3 overflow-y-auto p-3 sm:p-4" aria-live="polite" aria-relevant="additions text">{messages.map((message) => <div key={message.id} className={`ai-chat-message flex ${message.role === "user" ? "is-user justify-end" : "is-assistant justify-start"}`}><div className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${message.role === "user" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted/70"}`}>{message.role === "assistant" ? <><AssistantAnswer text={message.text} />{message.text.startsWith("İş akışı taslağı") && <WorkflowChecklist />}{message.source && <span className="mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground">{message.source === "estimate" ? "Tahmin" : message.source === "cloud" ? "Bulut" : "Yerel · 0 token"}</span>}</> : <p className="whitespace-pre-line">{message.text}</p>}{message.action && <Button size="sm" variant="outline" className="ai-message-action mt-2 h-8 rounded-lg bg-background" onClick={() => goTo(message.action!.route, message.action!.event,message.action!.draft)}>{message.action.label}<ChevronRight className="ml-1 size-3.5"/></Button>}{message.role === "assistant" && <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-border/50 pt-1"><span className="mr-auto text-[10px] text-muted-foreground">Yapay zekâ tarafından üretildi; hatalı olabilir. Mali/hukuki tavsiye değildir.</span><ReadAnswer text={message.text} /><ReplyTools text={message.text} correct={()=>{setReportingId(message.id);setReportNote("")}}/><Button type="button" variant="ghost" className="min-h-11 px-2 text-xs" onClick={() => { setReportingId(reportingId === message.id ? null : message.id); setReportNote(""); }}>Bildir</Button></div>}{reportingId === message.id && <form className="mt-2 grid gap-2" onSubmit={(event) => { event.preventDefault(); if (!me.data?.id) return; void supabase.from("ai_reports").insert({ user_id: me.data.id, scope: message.scope ?? scope, reason: reportReason, note: reportNote.slice(0, 300), answer_excerpt: message.text.slice(0, 500) }).then(({ error }) => { if (error) return; setReportingId(null); setReportNote(""); }); }}><select aria-label="Bildirim nedeni" className="h-10 rounded-lg border bg-background px-2 text-xs" value={reportReason} onChange={(event) => setReportReason(event.target.value)}>{["Yanlış bilgi", "Zararlı", "Uygunsuz", "Diğer"].map((reason) => <option key={reason}>{reason}</option>)}</select><Textarea maxLength={300} value={reportNote} onChange={(event) => setReportNote(event.target.value)} placeholder="İsteğe bağlı not (300 karakter)"/><Button type="submit" variant="outline" className="min-h-11">Bildirimi gönder</Button></form>}</div></div>)}{pending && <div className="ai-chat-message is-assistant flex"><div className="rounded-2xl bg-muted/70 px-4 py-3 text-xs text-muted-foreground"><span className="ai-thinking-bars" role="status" aria-label="Kayıtlar inceleniyor"><i/><i/><i/></span> Kayıtlar inceleniyor…</div></div>}
            {pending && <AssistantSteps />}
            {payrollDraft && <DraftPreview label="Yevmiye" value={`${payrollDraft.memberName} · ${formatTL(payrollDraft.amount)}`} />}
            {payrollDraft && <div className="rounded-2xl border border-primary/30 bg-primary/5 p-3.5"><div className="flex items-start justify-between gap-2"><div><p className="flex items-center gap-2 text-sm font-semibold"><Banknote className="size-4 text-primary"/> Yevmiye taslağı</p><p className="mt-1 text-xs text-muted-foreground">{payrollDraft.memberName} · {formatTL(payrollDraft.amount)} · bugün</p></div><button type="button" aria-label="Taslağı iptal et" onClick={() => setPayrollDraft(null)} className="rounded-lg p-1 text-muted-foreground hover:bg-muted"><X className="size-4"/></button></div><label className="mt-3 block text-xs font-medium" htmlFor="ai-workplace">İşyeri / çalışma kategorisi</label><select id="ai-workplace" value={workplaceId} onChange={(event) => setWorkplaceId(event.target.value)} className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm"><option value="">İşyeri seçin</option>{(workplaces.data ?? []).map((workplace) => <option key={workplace.id} value={workplace.id}>{String(workplace.payload.name ?? "İşyeri")}</option>)}</select><p className="mt-2 text-[11px] text-muted-foreground">Kayıt ancak aşağıdaki onaydan sonra bugünün tarihine eklenir.</p><Button className="mt-3 w-full rounded-xl" disabled={!workplaceId || savePayroll.isPending || workplaces.isLoading} onClick={confirmPayroll}>{savePayroll.isPending ? "Kaydediliyor…" : <><Check className="mr-2 size-4"/> Onayla ve kaydet</>}</Button></div>}
            <div ref={messageEnd}/>
          </div>
          <AssistantSpectrum active={listening} />
          {draft.trim().length>=2 && activeTab.prompts.find(s=>normalize(s).startsWith(normalize(draft))&&s!==draft) && <button className="min-h-11 text-left px-4 text-sm" onClick={()=>setDraft(activeTab.prompts.find(s=>normalize(s).startsWith(normalize(draft)))??draft)}>{activeTab.prompts.find(s=>normalize(s).startsWith(normalize(draft)))} ⇥</button>}
          <form onSubmit={handleSubmit} style={keyboardInset > 80 ? { bottom: keyboardInset } : undefined} className={`flex items-end gap-2 border-t p-3 ${keyboardInset > 80 ? "fixed inset-x-0 z-40 bg-card shadow-lg" : ""}`}><Input ref={composerInput} onKeyDown={e=>{if(e.key==="Tab"&&!e.shiftKey&&draft.trim().length>=2){const hint=activeTab.prompts.find(s=>normalize(s).startsWith(normalize(draft)));if(hint&&hint!==draft){e.preventDefault();setDraft(hint)}}}} type="text" autoFocus autoComplete="off" value={draft} onChange={(event) => setDraft(event.target.value)} disabled={Boolean(pending)} placeholder="Örn. Bu ayki giderimi özetle…" aria-label="Asistana mesaj yaz" className="min-h-11 rounded-xl"/><Button type="button" variant="outline" size="icon" onClick={beginVoice} disabled={!hasSpeech || geminiMode} title={geminiMode ? "Gemini modu metinle çalışır; gizlilik onayı gerektiren mikrofon aktarımı kapalı" : hasSpeech ? (listening ? "Dinlemeyi durdur" : "Sesli sor") : "Bu cihazda sesli tanıma kullanılamıyor"} aria-label={listening ? "Dinlemeyi durdur" : "Sesli soru"} className={`size-11 shrink-0 rounded-xl ${listening ? "animate-pulse border-primary text-primary" : ""}`}>{hasSpeech ? listening ? <MicOff className="size-4"/> : <Mic className="size-4"/> : <Headphones className="size-4 opacity-50"/>}</Button><Button type="submit" size="icon" disabled={!draft.trim() || Boolean(pending)} aria-label="Mesajı gönder" className="size-11 shrink-0 rounded-xl"><Send className="size-4"/></Button></form>
        </div>
      </div>
    </section>
    <p className="flex items-start gap-2 px-1 text-[11px] leading-5 text-muted-foreground"><CircleHelp className="mt-0.5 size-3.5 shrink-0"/> Bu sürüm dış bir üretken AI modeline bağlı değildir; yanıtlar kayıtlı verilerden hesaplanan kurallı özetlerdir. Finansal kayıtlar taslak olarak gösterilir ve kullanıcı onayı olmadan yazılmaz.</p>
  </div>;
}
