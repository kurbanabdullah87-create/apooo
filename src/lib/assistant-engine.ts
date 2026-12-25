import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { formatTL, todayISO } from "@/lib/finance";
import { maintenanceStatus, payrollEntryAmount, useRecords, useSaveRecord, type WorkRecord } from "@/lib/work";
import { parseVoiceJob } from "@/lib/voice-job";
import { forecastRevenueNext30Days } from "@/lib/revenue-forecast";
import { supabase } from "@/integrations/supabase/client";
import { jobDraft, isJobRequest, servicePriority } from "@/core/assistant";
import { classifyCommand, completionReport, normalizeCommand, similarJobEstimate, type AssistantScope } from "@/lib/assistant-planning";
import { complaintFlags, costImpact, notificationTime, repairDecision, repeatedLocations, seasonalCounts, similarNames, symptomChecklist, taskLines, warrantyFields } from "@/lib/assistant-routines";
import { cashStress, contractGaps, duplicateAmounts, historyEstimate, materialSuggestions, messageDraft, priorityJobs, searchNotes } from "@/lib/assistant-insights";
import { availableSlot, checklistForWork, materialDeviation, quoteScenarios, summarizeNote, translatedTemplate } from "@/lib/assistant-utilities";
import { jobWindow } from "@/lib/work";

type Scope = AssistantScope;
export type AssistantAction = { label: string; route: string; event?: string; draft?: ReturnType<typeof jobDraft> };
const normalize = normalizeCommand;
const sections: Record<Scope, { label: string; route: string }> = {
  work: { label: "İşler", route: "/isler" }, customers: { label: "Cari", route: "/cari" },
  finance: { label: "Raporlar", route: "/rapor" }, debt: { label: "Borçlar", route: "/borc" },
  equipment: { label: "Ekipman", route: "/ekipman" }, attendance: { label: "Puantaj", route: "/puantaj" },
};
const currentTab = (scope: Scope) => sections[scope];

export function replyFor(scope: Scope, question: string, data: {
  jobs: WorkRecord[]; payroll: WorkRecord[]; equipment: WorkRecord[]; maintenance: WorkRecord[]; attendance: WorkRecord[]; appointments: WorkRecord[];
  customers: ReturnType<typeof useCustomers>["data"]; transactions: ReturnType<typeof useTransactions>["data"]; expenses: ReturnType<typeof useExpenses>["data"];
}): { text: string; action?: AssistantAction } {
  const monthPrefix = todayISO().slice(0, 7);
  const q = normalize(question);
  const action = (label: string, route: string, event?: string): { action: AssistantAction } => ({ action: { label, route, ...(event ? { event } : {}) } });
  const jobs = data.jobs.map(({ payload }) => payload).filter(p=>!p.archived);
  if (/bu ay.*(?:biriktirebil|tasarruf edebil)/.test(q)) {
    if (!data.transactions || !data.expenses) return {text:"Finans kayıtları yüklenemedi. Tekrar deneyin."};
    const income=data.transactions.filter(r=>r.kind==="payment" && r.occurred_on.startsWith(monthPrefix)).reduce((n,r)=>n+r.amount,0);
    const expense=data.expenses.filter(r=>r.occurred_on.startsWith(monthPrefix)).reduce((n,r)=>n+r.amount,0);
    return {text:"Bu ay kayıtlı tahsilat "+formatTL(income)+", gider "+formatTL(expense)+". Birikime ayrılabilecek kayıtlı fark "+formatTL(Math.max(0,income-expense))+". Ödenmemiş borçlar ve gelecekteki giderler dahil değildir."};
  }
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
  const monthPrefix = todayISO().slice(0, 7);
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


export const assistantDailyLimit = 100;

function getCalls(key: string) {
  try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; }
}

export function useAssistantCloud(userId: string | undefined) {
  const [granted, setGranted] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const [calls, setCalls] = useState(0);
  const active = useRef<AbortController | null>(null);
  const cache = useRef(new Map<string, string>());
  const callKey = () => "saha.ai.calls:" + userId + ":" + todayISO();

  useEffect(() => {
    const onChange = () => setOnline(navigator.onLine);
    window.addEventListener("online", onChange);
    window.addEventListener("offline", onChange);
    return () => { window.removeEventListener("online", onChange); window.removeEventListener("offline", onChange); };
  }, []);

  useEffect(() => {
    let current = true;
    setGranted(false);
    setEnabled(false);
    cache.current.clear();
    setCalls(userId ? getCalls(callKey()) : 0);
    if (userId) {
      void supabase.from("ai_consents").select("granted_at,revoked_at").eq("user_id", userId).maybeSingle()
        .then(({ data, error }) => { if (current && !error) setGranted(Boolean(data?.granted_at && !data.revoked_at)); });
    }
    return () => { current = false; active.current?.abort(); };
  }, [userId]);

  function cancel() { active.current?.abort(); active.current = null; }

  async function setConsent(allow: boolean) {
    if (!userId) return false;
    if (!allow) { cancel(); setEnabled(false); cache.current.clear(); }
    const { error } = await supabase.from("ai_consents").upsert({
      user_id: userId, granted_at: allow ? new Date().toISOString() : null,
      revoked_at: allow ? null : new Date().toISOString(),
    });
    if (error) { toast.error(error.message); return false; }
    setGranted(allow);
    setEnabled(allow);
    try {
      const key = "app_ai_gemini_gdpr_" + userId;
      if (allow) localStorage.setItem(key, "granted"); else localStorage.removeItem(key);
    } catch { /* The server remains the source of consent. */ }
    return true;
  }

  async function summarize(scope: Scope, data: Parameters<typeof metricsFor>[1]) {
    if (!userId || !granted || !enabled || !navigator.onLine) return null;
    const context = metricsFor(scope, data);
    const key = JSON.stringify([scope, context]);
    const cached = cache.current.get(key);
    if (cached) return cached;
    const used = getCalls(callKey());
    if (Math.max(used, calls) >= assistantDailyLimit) return null;
    const next = Math.max(used, calls) + 1;
    setCalls(next);
    try { localStorage.setItem(callKey(), String(next)); } catch { /* Keep the in-memory count. */ }
    const request = new AbortController();
    active.current = request;
    try {
      const { data: result, error } = await supabase.functions.invoke<{ answer?: string }>("gemini-assistant", {
        signal: request.signal,
        body: { message: "Bu anonim sayısal özeti kısa ve anlaşılır biçimde açıkla.", scope, context },
      });
      if (request.signal.aborted) return null;
      if (error || typeof result?.answer !== "string") {
        setEnabled(false);
        return null;
      }
      const answer = result.answer.slice(0, 5_000);
      cache.current.set(key, answer);
      return answer;
    } catch {
      if (!request.signal.aborted) setEnabled(false);
      return null;
    } finally {
      if (active.current === request) active.current = null;
    }
  }

  return { granted, enabled, online, calls, setEnabled, setConsent, summarize, cancel };
}
