import { getAppLocale } from "@/lib/locale";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, BellRing, CalendarClock, Check, CreditCard, FileText, Plus, ReceiptText, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { Button } from "@/components/ui/button";
import { confirmAction } from "@/lib/native/dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatTL, todayISO } from "@/lib/finance";
import { useStructuredDraft } from "@/lib/form-draft";


type ScheduleRow = { no: number; due_on: string; principal: number; interest: number; fee: number; total: number; paid: number; paid_on: string | null };
type CcPayment = { id: string; installment_no: number; amount: number; paid_on: string; method: string; account: string; reference: string; note: string };
type CardPayload = { bank: string; card_type: string; last4: string; limit: number; statement_day?: number | null; due_day?: number | null; annual_rate: number; notes: string };
type PlanPayload = { card_id: string; card_name: string; bank: string; last4: string; merchant: string; category: string; purchase_date: string; cash_price: number; purchase_total: number; down_payment: number; principal: number; count: number; monthly_rate: number; monthly_fee: number; first_due: string; reference: string; notes: string; total_interest: number; total_fees: number; total_repayment: number; schedule: ScheduleRow[]; payments: CcPayment[] };
type CcRecord = { id: string; record_kind: "card" | "purchase"; card_id: string | null; name: string; payload: CardPayload | PlanPayload; created_at: string };

const today = todayISO();
const EMPTY: CcRecord[] = [];
const money = (value: number) => formatTL(Number(value) || 0);
const dateLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString(getAppLocale(), { day: "numeric", month: "short", year: "numeric" });
const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const remaining = (row: ScheduleRow) => Math.max(0, roundMoney(row.total - row.paid));

function addMonths(start: string, offset: number) {
  const [year = 1970, month = 1, day = 1] = start.split("-").map(Number);
  const value = month - 1 + offset;
  const y = year + Math.floor(value / 12);
  const m = ((value % 12) + 12) % 12;
  const last = new Date(y, m + 1, 0).getDate();
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

function addDays(start: string, offset: number) {
  const date = new Date(`${start}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function buildSchedule(principal: number, count: number, ratePercent: number, fee: number, firstDue: string): ScheduleRow[] {
  const rate = ratePercent / 100;
  const exactPayment = rate > 0 ? principal * rate / (1 - Math.pow(1 + rate, -count)) : principal / count;
  let balance = principal;
  return Array.from({ length: count }, (_, index) => {
    const interest = roundMoney(balance * rate);
    const paidPrincipal = index === count - 1 ? balance : Math.min(balance, roundMoney(exactPayment - interest));
    const installmentFee = roundMoney(fee);
    const total = roundMoney(paidPrincipal + interest + installmentFee);
    balance = Math.max(0, roundMoney(balance - paidPrincipal));
    return { no: index + 1, due_on: addMonths(firstDue, index), principal: roundMoney(paidPrincipal), interest, fee: installmentFee, total, paid: 0, paid_on: null };
  });
}

function payload<T>(value: CcRecord): T { return value.payload as T; }

export function CreditCardInstallments() {
  const qc = useQueryClient();
  const me = useMe();
  const canAddCard = true;
  const canAddPlan = true;
  const canRecordPayment = true;
  const [expanded, setExpanded] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [paymentPlan, setPaymentPlan] = useState<{ record: CcRecord; row: ScheduleRow } | null>(null);
  const [search, setSearch] = useState("");
  const [cardFilter, setCardFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState<"all" | "open" | "overdue" | "complete">("all");
  const [form, setForm] = useState({ bank: "", name: "", card_type: "credit", last4: "", limit: "", statement_day: "", due_day: "", annual_rate: "", notes: "" });
  const [purchase, setPurchase] = useState({ card_id: "", item: "", merchant: "", category: "Makine / ekipman", purchase_date: today, cash_price: "", purchase_total: "", down_payment: "0", count: "6", monthly_rate: "0", monthly_fee: "0", first_due: today, reference: "", notes: "" });
  const [payForm, setPayForm] = useState({ amount: "", paid_on: today, method: "Banka havalesi", account: "", reference: "", note: "" });
  const cardDraft = useStructuredDraft(cardOpen, "Kredi kartı", form, setForm);
  const planDraft = useStructuredDraft(planOpen, "Kart alışverişi", purchase, setPurchase);

  const records = useQuery({ queryKey: ["credit-card-records"], queryFn: async () => {
    const { data, error } = await supabase.from("credit_card_records").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as CcRecord[];
  }});
  const all = records.data ?? EMPTY;
  const cards = all.filter((r) => r.record_kind === "card");
  const plans = all.filter((r) => r.record_kind === "purchase");
  const schedules = (p: CcRecord) => payload<PlanPayload>(p).schedule ?? [];
  const outstanding = (p: CcRecord) => schedules(p).reduce((sum, row) => sum + remaining(row), 0);
  const totalRemaining = plans.reduce((sum, p) => sum + outstanding(p), 0);
  const allOpenDues = plans.flatMap((p) => schedules(p).filter((row) => remaining(row) > 0).map((row) => ({ p, row })));
  const nextDues = allOpenDues.filter(({ row }) => row.due_on <= addDays(today, 7)).sort((a, b) => a.row.due_on.localeCompare(b.row.due_on));
  const overdueDues = allOpenDues.filter(({ row }) => row.due_on < today);
  const dueNext30 = allOpenDues.filter(({ row }) => row.due_on >= today && row.due_on <= addDays(today, 30));
  const paidThisMonth = plans.reduce((sum, plan) => sum + (payload<PlanPayload>(plan).payments ?? []).filter((payment) => payment.paid_on.startsWith(today.slice(0, 7))).reduce((part, payment) => part + Number(payment.amount), 0), 0);
  const totalFinanceCost = plans.reduce((sum, plan) => { const p = payload<PlanPayload>(plan); return sum + Number(p.total_interest || 0) + Number(p.total_fees || 0); }, 0);
  const dueNext30Total = dueNext30.reduce((sum, item) => sum + remaining(item.row), 0);
  const overdueTotal = overdueDues.reduce((sum, item) => sum + remaining(item.row), 0);
  const filteredPlans = plans.filter((plan) => {
    const p = payload<PlanPayload>(plan);
    const planRows = schedules(plan);
    const openRows = planRows.filter((row) => remaining(row) > 0);
    const hasOverdue = openRows.some((row) => row.due_on < today);
    const matchesStatus = planFilter === "all" || (planFilter === "open" && openRows.length > 0) || (planFilter === "overdue" && hasOverdue) || (planFilter === "complete" && openRows.length === 0);
    const needle = search.trim().toLocaleLowerCase("tr-TR");
    const searchable = [plan.name, p.bank, p.card_name, p.last4, p.merchant, p.category, p.reference].join(" ").toLocaleLowerCase("tr-TR");
    return matchesStatus && (cardFilter === "all" || plan.card_id === cardFilter) && (!needle || searchable.includes(needle));
  }).sort((a, b) => {
    const aNext = schedules(a).filter((row) => remaining(row) > 0).sort((x, y) => x.due_on.localeCompare(y.due_on))[0]?.due_on ?? "9999-12-31";
    const bNext = schedules(b).filter((row) => remaining(row) > 0).sort((x, y) => x.due_on.localeCompare(y.due_on))[0]?.due_on ?? "9999-12-31";
    return aNext.localeCompare(bNext) || a.name.localeCompare(b.name, "tr-TR");
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["credit-card-records"] });
  const saveCard = useMutation({ mutationFn: async () => {
    const last4 = form.last4.replace(/\D/g, "");
    const limit = Number(form.limit);
    const statementDay = form.statement_day ? Number(form.statement_day) : null;
    const dueDay = form.due_day ? Number(form.due_day) : null;
    const annualRate = Number(form.annual_rate || 0);
    if (!form.bank.trim() || !form.name.trim() || last4.length !== 4 || !Number.isFinite(limit) || !(limit > 0) || limit > 999999999.99) throw new Error("Banka, kart adı, son 4 hane ve geçerli kart limiti zorunludur.");
    if ((statementDay !== null && (!Number.isInteger(statementDay) || statementDay < 1 || statementDay > 31)) || (dueDay !== null && (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31))) throw new Error("Hesap dökümü ve son ödeme günleri 1 ile 31 arasında olmalıdır.");
    if (!Number.isFinite(annualRate) || annualRate < 0 || annualRate > 1000) throw new Error("Yıllık akdi faiz oranı 0 ile 1000 arasında olmalıdır.");
    const cardPayload: CardPayload = { bank: form.bank.trim(), card_type: form.card_type, last4, limit, statement_day: statementDay, due_day: dueDay, annual_rate: annualRate, notes: form.notes.trim() };
    const { error } = await supabase.from("credit_card_records").insert({ record_kind: "card", card_id: null, name: form.name.trim(), payload: cardPayload });
    if (error) throw error;
  }, onSuccess: () => { cardDraft.clear(); void invalidate(); setCardOpen(false); setForm({ bank: "", name: "", card_type: "credit", last4: "", limit: "", statement_day: "", due_day: "", annual_rate: "", notes: "" }); toast.success("Kart kaydedildi"); }, onError: (error: Error) => toast.error(error.message) });

  const savePlan = useMutation({ mutationFn: async () => {
    const card = cards.find((c) => c.id === purchase.card_id);
    const total = Number(purchase.purchase_total);
    const cash = Number(purchase.cash_price || total);
    const down = Number(purchase.down_payment || 0);
    const count = Number(purchase.count);
    const monthlyRate = Number(purchase.monthly_rate || 0);
    const monthlyFee = Number(purchase.monthly_fee || 0);
    const principal = roundMoney(total - down);
    if (!card || !purchase.item.trim() || !Number.isFinite(total) || !(total > 0) || total > 999999999.99 || !Number.isFinite(cash) || cash < 0 || cash > 999999999.99 || !Number.isFinite(down) || down < 0 || down >= total || !Number.isInteger(count) || count < 1 || count > 120) throw new Error("Kartı, ürünü ve geçerli alışveriş / taksit bilgilerini girin.");
    if (!Number.isFinite(monthlyRate) || monthlyRate < 0 || monthlyRate > 100 || !Number.isFinite(monthlyFee) || monthlyFee < 0 || monthlyFee > 999999999.99) throw new Error("Aylık faiz 0–100, masraf ise geçerli ve pozitif bir tutar olmalıdır.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(purchase.purchase_date) || !/^\d{4}-\d{2}-\d{2}$/.test(purchase.first_due)) throw new Error("Alış ve ilk taksit tarihlerini kontrol edin.");
    const cardInfo = payload<CardPayload>(card);
    const schedule = buildSchedule(principal, count, monthlyRate, monthlyFee, purchase.first_due);
    const interest = roundMoney(schedule.reduce((sum, row) => sum + row.interest, 0));
    const fees = roundMoney(schedule.reduce((sum, row) => sum + row.fee, 0));
    const repay = roundMoney(down + schedule.reduce((sum, row) => sum + row.total, 0));
    const planPayload: PlanPayload = { card_id: card.id, card_name: card.name, bank: cardInfo.bank, last4: cardInfo.last4, merchant: purchase.merchant.trim(), category: purchase.category, purchase_date: purchase.purchase_date, cash_price: cash, purchase_total: total, down_payment: down, principal, count, monthly_rate: monthlyRate, monthly_fee: monthlyFee, first_due: purchase.first_due, reference: purchase.reference.trim(), notes: purchase.notes.trim(), total_interest: interest, total_fees: fees, total_repayment: repay, schedule, payments: [] };
    const { error } = await supabase.from("credit_card_records").insert({ record_kind: "purchase", card_id: card.id, name: purchase.item.trim(), payload: planPayload });
    if (error) throw error;
  }, onSuccess: () => { planDraft.clear(); void invalidate(); setPlanOpen(false); setPurchase((p) => ({ ...p, item: "", merchant: "", cash_price: "", purchase_total: "", down_payment: "0", reference: "", notes: "" })); toast.success("Kart alışverişi ve taksit planı oluşturuldu"); }, onError: (error: Error) => toast.error(error.message) });

  const recordPayment = useMutation({ mutationFn: async () => {
    if (!paymentPlan) throw new Error("Taksit seçilmedi.");
    const amount = roundMoney(Number(payForm.amount));
    const left = remaining(paymentPlan.row);
    if (!(amount > 0) || amount > left) throw new Error(`Ödeme kalan taksit tutarını aşamaz (${money(left)}).`);
    const { error } = await supabase.rpc("record_credit_card_installment_payment", {
      _purchase_id: paymentPlan.record.id,
      _installment_no: paymentPlan.row.no,
      _amount: amount,
      _paid_on: payForm.paid_on,
      _method: payForm.method,
      _account: payForm.account.trim(),
      _reference: payForm.reference.trim(),
      _note: payForm.note.trim(),
    });
    if (error) throw error;
  }, onSuccess: () => { void invalidate(); setPaymentPlan(null); setPayForm({ amount: "", paid_on: todayISO(), method: "Banka havalesi", account: "", reference: "", note: "" }); toast.success("Kart taksit ödemesi işlendi"); }, onError: (error: Error) => toast.error(error.message) });

  const deleteRecord = useMutation({ mutationFn: async (r: CcRecord) => {
    if (r.record_kind === "card" && plans.some((p) => p.card_id === r.id)) throw new Error("Bu kartta taksit planları var. Önce planları kapatıp silin.");
    const { error } = await supabase.from("credit_card_records").delete().eq("id", r.id);
    if (error) throw error;
  }, onSuccess: () => { void invalidate(); toast.success("Kayıt silindi"); }, onError: (error: Error) => toast.error(error.message) });

  const preview = useMemo(() => {
    const amount = Number(purchase.purchase_total || 0) - Number(purchase.down_payment || 0);
    const count = Math.max(1, Number(purchase.count || 1));
    const schedule = amount > 0 ? buildSchedule(amount, count, Number(purchase.monthly_rate || 0), Number(purchase.monthly_fee || 0), purchase.first_due) : [];
    return { installment: schedule[0]?.total ?? 0, total: Number(purchase.down_payment || 0) + schedule.reduce((sum, row) => sum + row.total, 0), interest: schedule.reduce((sum, row) => sum + row.interest, 0), fees: schedule.reduce((sum, row) => sum + row.fee, 0) };
  }, [purchase.count, purchase.down_payment, purchase.first_due, purchase.monthly_fee, purchase.monthly_rate, purchase.purchase_total]);

  return <div className="space-y-4">
    <div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Kredi Kartı Taksitleri</h2><p className="mt-1 text-sm text-muted-foreground">Kartlarını, alışveriş planlarını ve taksit ödemelerini ayrı takip et.</p></div><div className="flex flex-wrap justify-end gap-2">{<Button variant="outline" size="sm" onClick={() => setCardOpen(true)}><CreditCard className="mr-1 size-4"/>Kart ekle</Button>}{<Button size="sm" onClick={() => { setPurchase((p) => ({ ...p, card_id: cards[0]?.id ?? "" })); setPlanOpen(true); }} disabled={!cards.length}><Plus className="mr-1 size-4"/>Alışveriş ekle</Button>}</div></div>

    {<div className="rounded-2xl border p-8 text-center text-sm text-muted-foreground">Kart ve taksitler yükleniyor…</div>}

    <Dialog open={cardOpen} onOpenChange={setCardOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Kredi kartı ekle</DialogTitle></DialogHeader><form className="space-y-3" onChangeCapture={cardDraft.touch} onSubmit={(e) => { e.preventDefault(); saveCard.mutate(); }}>{cardDraft.available && <Button type="button" variant="outline" onClick={cardDraft.restore}>Taslağı aç</Button>}<div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Banka *</Label><Input required placeholder="Örn. İş Bankası" value={form.bank} onChange={(e) => setForm({ ...form, bank: e.target.value })}/></div><div className="space-y-2"><Label>Kart adı *</Label><Input required placeholder="Örn. Şirket kartı" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}/></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Kart türü</Label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.card_type} onChange={(e) => setForm({ ...form, card_type: e.target.value })}><option value="credit">Bireysel kredi kartı</option><option value="business">Ticari kredi kartı</option></select></div><div className="space-y-2"><Label>Son 4 hane *</Label><Input required inputMode="numeric" maxLength={4} placeholder="1234" value={form.last4} onChange={(e) => setForm({ ...form, last4: e.target.value.replace(/\D/g, "").slice(0, 4) })}/></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Kart limiti (₺) *</Label><Input required type="number" min="1" step="0.01" value={form.limit} onChange={(e) => setForm({ ...form, limit: e.target.value })}/></div><div className="space-y-2"><Label>Yıllık akdi faiz (%)</Label><Input type="number" min="0" step="0.01" value={form.annual_rate} onChange={(e) => setForm({ ...form, annual_rate: e.target.value })}/></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Hesap dökümü kesim günü</Label><Input type="number" min="1" max="31" placeholder="15" value={form.statement_day} onChange={(e) => setForm({ ...form, statement_day: e.target.value })}/></div><div className="space-y-2"><Label>Son ödeme günü</Label><Input type="number" min="1" max="31" placeholder="25" value={form.due_day} onChange={(e) => setForm({ ...form, due_day: e.target.value })}/></div></div><div className="space-y-2"><Label>Kart notu</Label><Textarea rows={2} placeholder="Ek kart sahibi, şirket kartı, otomatik ödeme notu…" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}/></div><Button type="submit" className="w-full" disabled={saveCard.isPending}>{saveCard.isPending ? "Kaydediliyor…" : "Kartı kaydet"}</Button></form></DialogContent></Dialog>

    <Dialog open={planOpen} onOpenChange={setPlanOpen}><DialogContent className="max-h-[92dvh] overflow-y-auto"><DialogHeader><DialogTitle>Kart alışverişi ve taksit planı</DialogTitle></DialogHeader><form className="space-y-3" onChangeCapture={planDraft.touch} onSubmit={(e) => { e.preventDefault(); savePlan.mutate(); }}>{planDraft.available && <Button type="button" variant="outline" onClick={planDraft.restore}>Taslağı aç</Button>}<div className="space-y-2"><Label>Kullanılacak kart *</Label><select required className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={purchase.card_id} onChange={(e) => setPurchase({ ...purchase, card_id: e.target.value })}><option value="">Kart seçin</option>{cards.map((c) => <option key={c.id} value={c.id}>{payload<CardPayload>(c).bank} · {c.name} · •••• {payload<CardPayload>(c).last4}</option>)}</select></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Alınan ürün / makine *</Label><Input required placeholder="Örn. JCB 3CX kepçe" value={purchase.item} onChange={(e) => setPurchase({ ...purchase, item: e.target.value })}/></div><div className="space-y-2"><Label>Satıcı / mağaza</Label><Input placeholder="Firma adı" value={purchase.merchant} onChange={(e) => setPurchase({ ...purchase, merchant: e.target.value })}/></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Kategori</Label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={purchase.category} onChange={(e) => setPurchase({ ...purchase, category: e.target.value })}>{["Makine / ekipman","Akaryakıt","Malzeme","Elektronik","Araç","İşletme gideri","Diğer"].map((x) => <option key={x}>{x}</option>)}</select></div><div className="space-y-2"><Label>Alış tarihi *</Label><Input type="date" required value={purchase.purchase_date} onChange={(e) => setPurchase({ ...purchase, purchase_date: e.target.value })}/></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Nakit fiyatı (₺)</Label><Input type="number" min="0" step="0.01" placeholder="Taksitsiz fiyat" value={purchase.cash_price} onChange={(e) => setPurchase({ ...purchase, cash_price: e.target.value })}/></div><div className="space-y-2"><Label>Karttan çekilen toplam (₺) *</Label><Input type="number" required min="0.01" step="0.01" value={purchase.purchase_total} onChange={(e) => setPurchase({ ...purchase, purchase_total: e.target.value })}/></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Peşin ödeme (₺)</Label><Input type="number" min="0" step="0.01" value={purchase.down_payment} onChange={(e) => setPurchase({ ...purchase, down_payment: e.target.value })}/></div><div className="space-y-2"><Label>Taksit sayısı *</Label><Input type="number" required min="1" max="120" value={purchase.count} onChange={(e) => setPurchase({ ...purchase, count: e.target.value })}/></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Aylık taksit faizi (%)</Label><Input type="number" min="0" step="0.01" value={purchase.monthly_rate} onChange={(e) => setPurchase({ ...purchase, monthly_rate: e.target.value })}/></div><div className="space-y-2"><Label>Aylık masraf / komisyon (₺)</Label><Input type="number" min="0" step="0.01" value={purchase.monthly_fee} onChange={(e) => setPurchase({ ...purchase, monthly_fee: e.target.value })}/></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>İlk taksit tarihi *</Label><Input type="date" required value={purchase.first_due} onChange={(e) => setPurchase({ ...purchase, first_due: e.target.value })}/></div><div className="space-y-2"><Label>Hesap dökümü / işlem referansı</Label><Input placeholder="Slip veya hesap dökümü no" value={purchase.reference} onChange={(e) => setPurchase({ ...purchase, reference: e.target.value })}/></div></div><div className="space-y-2"><Label>Not / garanti / sözleşme ayrıntısı</Label><Textarea rows={2} placeholder="Seri no, garanti süresi, satıcı iletişimi, vade notu…" value={purchase.notes} onChange={(e) => setPurchase({ ...purchase, notes: e.target.value })}/></div><div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-3 text-xs sm:grid-cols-4"><div><p className="text-muted-foreground">Aylık ilk taksit</p><strong>{money(preview.installment)}</strong></div><div><p className="text-muted-foreground">Faiz toplamı</p><strong>{money(preview.interest)}</strong></div><div><p className="text-muted-foreground">Ücret toplamı</p><strong>{money(preview.fees)}</strong></div><div><p className="text-muted-foreground">Toplam ödeme</p><strong>{money(preview.total)}</strong></div></div><Button type="submit" className="w-full" disabled={savePlan.isPending}>{savePlan.isPending ? "Plan oluşturuluyor…" : "Alışverişi kaydet ve taksitleri oluştur"}</Button></form></DialogContent></Dialog>

    <Dialog open={Boolean(paymentPlan)} onOpenChange={(open) => { if (!open) setPaymentPlan(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Kart taksit ödemesi</DialogTitle></DialogHeader>{paymentPlan && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); recordPayment.mutate(); }}><div className="rounded-xl bg-muted p-3 text-sm"><strong>{paymentPlan.record.name}</strong><p className="mt-1 text-xs text-muted-foreground">{paymentPlan.row.no}. taksit · vade {dateLabel(paymentPlan.row.due_on)} · kalan {money(remaining(paymentPlan.row))}</p></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Ödeme tutarı (₺) *</Label><Input type="number" min="0.01" max={remaining(paymentPlan.row)} step="0.01" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}/></div><div className="space-y-2"><Label>Ödeme tarihi *</Label><Input type="date" required value={payForm.paid_on} onChange={(e) => setPayForm({ ...payForm, paid_on: e.target.value })}/></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Ödeme kanalı</Label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}>{["Banka havalesi","Karttan otomatik ödeme","Nakit","Başka hesap"].map((x) => <option key={x}>{x}</option>)}</select></div><div className="space-y-2"><Label>Ödeme yapılan hesap</Label><Input placeholder="Banka / hesap adı" value={payForm.account} onChange={(e) => setPayForm({ ...payForm, account: e.target.value })}/></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Banka işlem referansı</Label><Input value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}/></div><div className="space-y-2"><Label>Ödeme notu</Label><Input value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}/></div></div><Button className="w-full" type="submit" disabled={recordPayment.isPending}>{recordPayment.isPending ? "Kaydediliyor…" : "Ödemeyi kaydet"}</Button></form>}</DialogContent></Dialog>
  </div>;
}
