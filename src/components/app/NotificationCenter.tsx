import { getAppLocale } from "@/lib/locale";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Bell, CalendarClock, CheckCheck, HandCoins, Timer, Wrench } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useMe } from "@/hooks/use-me";
import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { formatTL, overdueAmount, todayISO } from "@/lib/finance";
import { elapsedSeconds, maintenanceStatus, useRecords } from "@/lib/work";
import { supabase } from "@/integrations/supabase/client";

type Notice = { id: string; title: string; detail: string; kind: "money" | "equipment" | "appointment" | "timer" | "debt"; open: () => void };

export function NotificationCenter() {
  const me = useMe();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [markingRead, setMarkingRead] = useState<string | null>(null);
  // This component is mounted in the global app shell. Load its potentially
  // large business datasets only when the user actually opens notifications.
  const customers = useCustomers(open);
  const transactions = useTransactions(open);
  const expenses = useExpenses(open);
  const extras = useRecords("extra_item", open);
  const tasks = useRecords("plan_task", open);
  const equipment = useRecords("equipment", open);
  const jobs = useRecords("job", open);
  const appointments = useRecords("appointment", open);
  const canSeeDebt = true;
  const today = todayISO();
  const recentOverdueDate = new Date(`${today}T12:00:00`);
  recentOverdueDate.setDate(recentOverdueDate.getDate() - 90);
  const debtWindowStart = `${recentOverdueDate.getFullYear()}-${String(recentOverdueDate.getMonth() + 1).padStart(2, "0")}-${String(recentOverdueDate.getDate()).padStart(2, "0")}`;
  const debtWindowEndDate = new Date(`${today}T12:00:00`);
  debtWindowEndDate.setDate(debtWindowEndDate.getDate() + 7);
  const debtWindowEnd = `${debtWindowEndDate.getFullYear()}-${String(debtWindowEndDate.getMonth() + 1).padStart(2, "0")}-${String(debtWindowEndDate.getDate()).padStart(2, "0")}`;
  const debtRows = useQuery({ queryKey: ["debt-records"], enabled: canSeeDebt && open, staleTime: 5 * 60_000, queryFn: async () => {
    const { data, error } = await supabase.from("debt_records").select("id,name,direction").limit(500);
    if (error) throw error;
    return data ?? [];
  }});
  const debtInstallments = useQuery({ queryKey: ["debt-notification-installments", debtWindowStart, debtWindowEnd], enabled: canSeeDebt && open, staleTime: 5 * 60_000, queryFn: async () => {
    const { data, error } = await supabase.from("debt_installments").select("id,debt_id,installment_no,amount,paid_amount,due_on").gte("due_on", debtWindowStart).lte("due_on", debtWindowEnd).order("due_on").limit(500);
    if (error) throw error;
    return data ?? [];
  }});
  const debtPromises = useQuery({ queryKey: ["debt-notification-promises", debtWindowStart, debtWindowEnd], enabled: canSeeDebt && open, staleTime: 5 * 60_000, queryFn: async () => {
    const { data, error } = await supabase.from("debt_payment_promises").select("id,debt_id,amount,paid_amount,promised_on,note,status").eq("status", "open").gte("promised_on", debtWindowStart).lte("promised_on", debtWindowEnd).limit(500);
    if (error) throw error;
    return data ?? [];
  }});
  const creditPlans = useQuery({ queryKey: ["credit-card-records"], enabled: canSeeDebt && open, staleTime: 5 * 60_000, queryFn: async () => {
    const { data, error } = await supabase.from("credit_card_records").select("id,name,payload").eq("record_kind", "purchase").limit(500);
    if (error) throw error;
    return data ?? [];
  }});
  const [dismissed, setDismissed] = useState<string[]>([]);
  const storageKey = `saha-notifications-read:${me.data?.id ?? "guest"}`;

  useEffect(() => {
    try { const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]"); setDismissed(Array.isArray(saved) && saved.every((item) => typeof item === "string") ? saved : []); }
    catch { setDismissed([]); }
  }, [storageKey]);

  const notices = useMemo<Notice[]>(() => {
    const result: Notice[] = [];
    const txs = transactions.data ?? [];
    const transactionsByCustomer = new Map<string, typeof txs>();
    for (const tx of txs) {
      const customerTxs = transactionsByCustomer.get(tx.customer_id) ?? [];
      customerTxs.push(tx);
      transactionsByCustomer.set(tx.customer_id, customerTxs);
    }
    for (const customer of customers.data ?? []) {
      const overdue = overdueAmount(transactionsByCustomer.get(customer.id) ?? [], new Date(), customer.payment_due_days ?? 15);
      if (overdue > 0) result.push({
        id: `overdue:${customer.id}`, kind: "money", title: `${customer.name} · vadesi geçmiş alacak`, detail: formatTL(overdue),
        open: () => { setOpen(false); void navigate({ to: "/cari/$id", params: { id: customer.id } }); },
      });
    }
    for (const item of equipment.data ?? []) {
      const maintenance = maintenanceStatus(item.payload);
      if (maintenance.level === "warn" || maintenance.level === "over" || item.payload["maintenance_blocked"] === true) result.push({
        id: `maintenance:${item.id}`, kind: "equipment", title: `${String(item.payload.name ?? "Ekipman")} · bakım`,
        detail: maintenance.level === "over" ? `Bakım ${Math.abs(maintenance.remaining).toFixed(1)} saat gecikti.` : maintenance.level === "warn" ? `Bakım için ${maintenance.remaining.toFixed(1)} saat kaldı.` : "Bakım nedeniyle ekipman kilitli.",
        open: () => { setOpen(false); void navigate({ to: "/ekipman" }); },
      });
    }
    for (const appointment of appointments.data ?? []) {
      if (appointment.payload.date === today && appointment.payload.status !== "Tamamlandı" && appointment.payload.status !== "İptal") result.push({
        id: `appointment:${appointment.id}`, kind: "appointment", title: "Bugün randevu var", detail: `${String(appointment.payload.time ?? "Saat belirtilmedi")} · ${String(appointment.payload.title ?? appointment.payload["customer_name"] ?? "Randevu")}`,
        open: () => { setOpen(false); void navigate({ to: "/randevu" }); },
      });
    }
    const debtNames = new Map((debtRows.data ?? []).map((d) => [d.id, d]));
    const weekAhead = new Date(`${today}T12:00:00`);
    weekAhead.setDate(weekAhead.getDate() + 7);
    const weekDate = `${weekAhead.getFullYear()}-${String(weekAhead.getMonth() + 1).padStart(2, "0")}-${String(weekAhead.getDate()).padStart(2, "0")}`;
    for (const installment of debtInstallments.data ?? []) {
      const remaining = Number(installment.amount) - Number(installment.paid_amount);
      if (remaining <= 0 || installment.due_on > weekDate) continue;
      const debt = debtNames.get(installment.debt_id);
      if (!debt) continue;
      const late = installment.due_on < today;
      result.push({ id: `debt:${installment.id}`, kind: "debt", title: `${late ? "Geciken taksit" : installment.due_on === today ? "Bugün taksit vadesi" : "Yaklaşan taksit"} · ${debt.name}`, detail: `${debt.direction === "payable" ? "Ödenecek" : "Tahsil edilecek"} · ${installment.installment_no}. taksit · ${formatTL(remaining)} · vade ${new Date(`${installment.due_on}T12:00:00`).toLocaleDateString(getAppLocale())}`, open: () => { setOpen(false); void navigate({ to: "/borc" }); } });
    }
    for (const promise of debtPromises.data ?? []) {
      if (promise.promised_on > weekDate) continue;
      const debt = debtNames.get(promise.debt_id);
      const remaining = Math.max(0, Number(promise.amount) - Number(promise.paid_amount));
      if (!debt || remaining <= 0) continue;
      const late = promise.promised_on < today;
      result.push({
        id: `debt-promise:${promise.id}:${promise.promised_on}`,
        kind: "debt",
        title: `${late ? "Geciken ödeme sözü" : promise.promised_on === today ? "Bugün ödeme sözü" : "Yaklaşan ödeme sözü"} · ${debt.name}`,
        detail: `${debt.direction === "payable" ? "Ödenecek" : "Tahsil edilecek"} · kalan ${formatTL(remaining)} · söz tarihi ${new Date(`${promise.promised_on}T12:00:00`).toLocaleDateString(getAppLocale())}${promise.note ? ` · ${promise.note}` : ""}`,
        open: () => { setOpen(false); void navigate({ to: "/borc" }); },
      });
    }
    const weekAheadForCards = new Date(`${today}T12:00:00`);
    weekAheadForCards.setDate(weekAheadForCards.getDate() + 7);
    const weekCardDate = `${weekAheadForCards.getFullYear()}-${String(weekAheadForCards.getMonth() + 1).padStart(2, "0")}-${String(weekAheadForCards.getDate()).padStart(2, "0")}`;
    for (const plan of creditPlans.data ?? []) {
      const payload = plan.payload as { bank?: string; last4?: string; schedule?: { no: number; due_on: string; total: number; paid: number }[] };
      for (const installment of payload.schedule ?? []) {
        const remaining = Math.max(0, Number(installment.total) - Number(installment.paid));
        if (remaining <= 0 || installment.due_on > weekCardDate) continue;
        const late = installment.due_on < today;
        result.push({ id: `credit-card:${plan.id}:${installment.no}`, kind: "debt", title: `${late ? "Geciken kart taksiti" : installment.due_on === today ? "Bugün kart taksiti" : "Yaklaşan kart taksiti"} · ${plan.name}`, detail: `${payload.bank ?? "Kredi kartı"} · •••• ${payload.last4 ?? "----"} · ${installment.no}. taksit · ${formatTL(remaining)} · vade ${new Date(`${installment.due_on}T12:00:00`).toLocaleDateString(getAppLocale())}`, open: () => { setOpen(false); void navigate({ to: "/borc" }); } });
      }
    }
    for (const job of jobs.data ?? []) {
      if (job.payload.started_at && elapsedSeconds(job.payload, Date.now()) >= 8 * 3600) result.push({
        id: `timer:${job.id}:${String(job.payload.started_at)}`, kind: "timer", title: `Uzun süredir açık kronometre · ${String(job.payload.title ?? "İş")}`,
        detail: "İş süresinin doğru kaydedildiğini kontrol edin.", open: () => { setOpen(false); void navigate({ to: "/isler" }); },
      });
    }
    const weekStart = new Date(today + "T12:00:00");
    weekStart.setDate(weekStart.getDate() - (weekStart.getDay()+6)%7);
    const from = [weekStart.getFullYear(),String(weekStart.getMonth()+1).padStart(2,"0"),String(weekStart.getDate()).padStart(2,"0")].join("-");
    if (transactions.data && expenses.data) {
      const income = txs.filter(r=>r.kind==="payment" && r.occurred_on>=from && r.occurred_on<=today).reduce((n,r)=>n+r.amount,0);
      const out = expenses.data.filter(r=>r.occurred_on>=from && r.occurred_on<=today).reduce((n,r)=>n+r.amount,0);
      result.push({id:"weekly-finance:"+from,title:"Haftalık finans özeti",kind:"money",detail:"Tahsilat "+formatTL(income)+" · Gider "+formatTL(out)+" · Net "+formatTL(income-out),open:()=>{setOpen(false);void navigate({to:"/saglik"});}});
    }
    for (const r of extras.data ?? []) {
      const p=r.payload;
      if ((p.feature==="cheque" && p.status==="open" || p.feature==="loan" && p.status==="out") && String(p.due||"")<=debtWindowEnd)
        result.push({id:"extra-due:"+r.id,title:"Vade / iade · "+String(p.name),kind:"debt",detail:String(p.due),open:()=>{setOpen(false);void navigate({to:p.feature==="loan"?"/ekipman":"/saglik"});}});
      if(p.feature==="birthday" && String(p.date||"").slice(5)===today.slice(5))
        result.push({id:"special-day:"+r.id+":"+today,title:"Özel gün · "+String(p.name),kind:"money",detail:"Mesaj şablonunu müşteri ekranından açın.",open:()=>{setOpen(false);void navigate({to:"/cari"});}});
    }
    for(const r of tasks.data ?? []) if(r.payload.status!=="Bitti" && r.payload.due && String(r.payload.due)<=debtWindowEnd)
      result.push({id:"task-due:"+r.id+":"+r.payload.due,title:"Hatırlatma · "+String(r.payload.title),kind:"timer",detail:String(r.payload.due),open:()=>{setOpen(false);void navigate({to:"/gorevler"});}});
    return result.sort((a, b) => a.title.localeCompare(b.title, "tr-TR")).slice(0, 100);
  }, [appointments.data, creditPlans.data, customers.data, debtInstallments.data, debtPromises.data, debtRows.data, equipment.data, expenses.data, extras.data, jobs.data, me.data, navigate, tasks.data, today, transactions.data, debtWindowEnd]);

  const unread = notices.filter((item) => !dismissed.includes(item.id));
  const markAllRead = () => {
    const next = [...new Set([...dismissed, ...unread.map((item) => item.id)])];
    setDismissed(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* optional device storage */ }
  };
  const openNotice = (notice: Notice) => {
    if (markingRead) return;
    setMarkingRead(notice.id);
    window.setTimeout(() => {
      const next = [...new Set([...dismissed, notice.id])];
      setDismissed(next);
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* optional device storage */ }
      setMarkingRead(null);
      notice.open();
    }, 250);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild><Button variant="ghost" size="icon" className="relative" aria-label={`Bildirimler${unread.length ? `, ${unread.length} yeni` : ""}`} title="Bildirim merkezi">
        <Bell className={`size-5 ${unread.length ? "notification-bell-unread" : ""}`} />
        {unread.length > 0 && <span className="absolute right-0.5 top-0.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold leading-none text-destructive-foreground">{unread.length > 9 ? "9+" : unread.length}</span>}
      </Button></SheetTrigger>
      <SheetContent side="right" className="h-full w-[min(92vw,390px)] max-w-none overflow-y-auto p-6 text-foreground">
          <SheetHeader className="pr-10 text-left"><SheetTitle>Bildirim merkezi</SheetTitle><SheetDescription>Geciken alacak, ekipman bakımı ve saha hatırlatmaları.</SheetDescription></SheetHeader>
          <p className="mt-3 rounded-xl bg-secondary/70 p-3 text-xs leading-5 text-muted-foreground">Bu uyarılar uygulamadaki kayıtlarından üretilir ve okundu bilgisi bu cihazda saklanır.</p>
          {unread.length > 0 && <Button variant="ghost" size="sm" className="mt-3" onClick={markAllRead}><CheckCheck className="size-4"/>Tümünü okundu işaretle</Button>}
          <div className="mt-3 space-y-2">
            {unread.map((notice) => {
              const Icon = notice.kind === "money" ? AlertTriangle : notice.kind === "equipment" ? Wrench : notice.kind === "timer" ? Timer : notice.kind === "debt" ? HandCoins : CalendarClock;
              return <button type="button" key={notice.id} onClick={() => openNotice(notice)} className={`flex w-full items-start gap-3 rounded-2xl border bg-card p-3 text-left transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${markingRead === notice.id ? "notice-read-exit" : ""}`}>
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-4"/></span>
                <span className="min-w-0"><span className="block text-sm font-semibold">{notice.title}</span><span className="mt-1 block text-xs text-muted-foreground">{notice.detail}</span></span>
              </button>;
            })}
            {unread.length === 0 && <div className="app-empty-enter rounded-2xl border border-dashed p-8 text-center"><CheckCheck className="mx-auto size-7 text-emerald-500"/><p className="mt-2 text-sm font-medium">Her şey güncel</p><p className="mt-1 text-xs text-muted-foreground">Önemli bir durum oluştuğunda burada gösterilir.</p></div>}
          </div>
      </SheetContent>
    </Sheet>
  );
}
