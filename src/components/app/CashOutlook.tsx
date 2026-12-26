import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarRange } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useUpcomingInstallments } from "@/lib/reminders";
import { formatTL, todayISO } from "@/lib/finance";
import { scheduledCashFlow } from "@/lib/business-insights";

function Forecast() {
  const [days, setDays] = useState<7 | 30>(30);
  const installments = useUpcomingInstallments(true);
  const debts = useQuery({ queryKey: ["debt-records"], queryFn: async () => {
    const { data, error } = await supabase.from("debt_records").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  } });
  const today = todayISO();
  const end = new Date(`${today}T12:00:00`);
  end.setDate(end.getDate() + days);
  const endDate = end.toLocaleDateString("sv-SE");
  const forecast = scheduledCashFlow(installments.data ?? [], debts.data ?? [], today, endDate);
  if (installments.isLoading || debts.isLoading) return <p role="status" className="text-sm text-muted-foreground">Plan yükleniyor…</p>;
  if (installments.isError || debts.isError) return <button type="button" className="text-sm text-destructive" onClick={() => { void installments.refetch(); void debts.refetch(); }}>Plan alınamadı · yeniden dene</button>;
  return <div className="space-y-3">
    <div className="flex gap-2">{([7, 30] as const).map(n => <button type="button" key={n} aria-pressed={days === n} onClick={() => setDays(n)} className={`min-h-10 rounded-xl border px-3 text-sm ${days === n ? "border-primary bg-primary/10 text-primary" : ""}`}>{n} gün</button>)}</div>
    <div className="grid grid-cols-3 gap-2">{[["Beklenen giriş", forecast.incoming], ["Beklenen çıkış", forecast.outgoing], ["Net fark", forecast.net]].map(([label, amount]) => <div key={String(label)} className="min-w-0 rounded-xl border bg-background p-2"><p className="text-xs text-muted-foreground">{label}</p><p className="num break-words text-sm font-semibold">{formatTL(Number(amount))}</p></div>)}</div>
    <p className="text-xs text-muted-foreground">{forecast.count} açık taksit · yalnız kayıtlı vade planlarına dayanır. Gerçekleşmiş bakiye değildir.</p>
    <Link to="/borc" className="text-sm font-medium text-primary">Vade planını aç →</Link>
  </div>;
}

export function CashOutlook() {
  const [open, setOpen] = useState(false);
  return <section className="rounded-2xl border bg-card p-4">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center gap-2 text-left font-semibold"><CalendarRange className="size-5 text-primary"/>Nakit akışı görünümü <span className="ml-auto text-muted-foreground">{open ? "−" : "+"}</span></button>
    {open && <Forecast/>}
  </section>;
}
