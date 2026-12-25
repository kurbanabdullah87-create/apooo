import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useExpenses } from "@/lib/data";
import { useLanguage } from "@/lib/language";
import { Input } from "@/components/ui/input";
import { emergencyFundTarget, formatSavingsUnit, parseSavingsAmount, savingsToday } from "@/lib/savings-goals";

function lastMonth() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}

export function EmergencyFundCalculator() {
  const { t } = useLanguage();
  const expenses = useExpenses();
  const [month, setMonth] = useState(lastMonth);
  const [months, setMonths] = useState(3);
  const [manual, setManual] = useState("");
  const rows = (expenses.data || []).filter(e => e.occurred_on.slice(0, 7) === month);
  const recorded = rows.reduce((sum, e) => sum + Math.round(Number(e.amount) * 100), 0);
  const monthly = manual.trim() ? parseSavingsAmount(manual) : rows.length ? recorded : null;
  const target = monthly === null ? null : emergencyFundTarget(monthly, months);
  return <section className="space-y-3 rounded-3xl border bg-card/50 p-4 sm:p-6">
    <header className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /><h2 className="text-lg font-semibold">{t("Acil durum fonu hesaplayıcı")}</h2></header>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="grid gap-1 text-sm">{t("Gider ayı")}<Input type="month" value={month} max={savingsToday().slice(0, 7)} onChange={e => setMonth(e.target.value)} /></label>
      <label className="grid gap-1 text-sm">{t("Koruma süresi")}<select className="h-10 rounded-md border bg-background px-3" value={months} onChange={e => setMonths(Number(e.target.value))}>
        {[3, 4, 5, 6].map(n => <option key={n} value={n}>{n} {t("ay")}</option>)}
      </select></label>
      <label className="grid gap-1 text-sm">{t("Aylık gideri elle gir (isteğe bağlı)")}<Input inputMode="decimal" value={manual} onChange={e => setManual(e.target.value)} placeholder={rows.length ? formatSavingsUnit(recorded, "TRY") : "0,00"} /></label>
    </div>
    {expenses.isError && !manual ? <p role="alert" className="text-sm text-destructive">{t("Giderler yüklenemedi. Tutarı elle girebilirsiniz.")}</p>
      : expenses.isLoading && !manual ? <p>{t("Yükleniyor")}</p>
      : target === null ? <p className="text-sm text-muted-foreground">{t("Hesaplamak için gider bulunan bir ay seçin veya tutarı girin.")}</p>
      : <p className="rounded-xl bg-muted p-3 text-sm">{t("Önerilen acil fon")} · <strong className="text-lg text-primary">{formatSavingsUnit(target, "TRY")}</strong></p>}
  </section>;
}
