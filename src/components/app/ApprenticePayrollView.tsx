import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Download, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { paymentRows, paymentTotals, type ApprenticePayment } from "@/lib/apprentice-payments";
import { formatCurrency } from "@/lib/currency";
import { saveFile } from "@/lib/file-transfer";
import type { PayrollLine } from "@/lib/payroll-monthly";
import type { ApprenticeSection } from "@/lib/apprentice-navigation";
import { ApprenticeCharts } from "@/components/app/ApprenticeCharts";

const localMonth = () => {
  const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const labels = { payroll: "Yevmiye", advance: "Avans", payment: "Ödeme", job: "İş" };
export function ApprenticePayrollView({ records, name, loading, failed, retry, section = "panel" }: {
  records: ApprenticePayment[]; name: string; loading: boolean; failed: boolean; retry: () => void; section?: ApprenticeSection;
}) {
  const [month, setMonth] = useState(localMonth);
  const [day, setDay] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [search, setSearch] = useState("");
  const rows = paymentRows(records, month);
  const totals = paymentTotals(rows);
  const first = new Date(month + "-01T12:00:00");
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const monthLabel = first.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
  const changeMonth = (value: string) => { if (value) { setMonth(value); setDay(null); } };
  const shift = (n: number) => {
    const date = new Date(first); date.setMonth(date.getMonth() + n);
    changeMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`);
  };
  async function download() {
    setPdfBusy(true); setPdfError("");
    try {
      const lines: PayrollLine[] = rows.flatMap(r => r.kind === "job" ? [] : [{
        id: r.id, kind: r.kind, date: r.date, amount: r.total, currency: r.currency,
        description: String(r.payload.workplace_name || r.payload.notes || ""),
        days: r.kind === "payroll" ? Number(r.payload.days ?? 1) : 0,
        overtime: Number(r.payload.overtime_hours ?? 0),
      }]);
      const { buildMonthlyPayrollPdf } = await import("@/lib/payroll-monthly-pdf");
      const pdf = await buildMonthlyPayrollPdf(name, "İşveren", month, lines);
      await saveFile(pdf, `yevmiye-${month}.pdf`);
    } catch { setPdfError("PDF hazırlanamadı. Bağlantınızı kontrol edip yeniden deneyin."); }
    finally { setPdfBusy(false); }
  }
  const renderRow = (r: typeof rows[number]) => <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
    <div className="min-w-0"><p className="font-semibold">{labels[r.kind]}</p>
      <p className="text-xs text-muted-foreground">{r.date.split("-").reverse().join(".")}
        {r.kind === "payroll" && ` · ${String(r.payload.status || "Çalışma")} · ${String(r.payload.days ?? 1)} gün`}</p>
      {r.payload.workplace_name != null && <p className="break-words text-xs text-muted-foreground">{String(r.payload.workplace_name)}</p>}
    </div>
    {r.kind !== "job" && <strong className="text-right tabular-nums">{formatCurrency(r.total, r.currency, 2)}</strong>}
  </div>;
  const filtered = rows.filter(r => [labels[r.kind], r.date, r.payload.notes, r.payload.workplace_name, r.total, r.currency].join(" ").toLocaleLowerCase("tr-TR").includes(search.toLocaleLowerCase("tr-TR").trim()));
  return <div className="mx-auto max-w-4xl space-y-4 pb-4">
    <header className="dashboard-finance-hero relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-card via-card to-primary/[0.08] p-4 sm:p-6">
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Çalışan paneli · Salt okunur</p>
      <h1 className="mt-1 text-xl font-bold sm:text-2xl">{section === "panel" ? "Genel bakış" : section === "takvim" ? "Yevmiye takvimi" : "Ödemelerim"}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{name} · Kendi çalışma ve ödeme kayıtlarınız</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="icon" aria-label="Önceki ay" onClick={() => shift(-1)}><ChevronLeft/></Button>
        <Input aria-label="Yevmiye dönemi" type="month" value={month} onChange={e => changeMonth(e.target.value)} className="w-auto"/>
        <Button variant="secondary" size="icon" aria-label="Sonraki ay" onClick={() => shift(1)}><ChevronRight/></Button>
        <Button variant="secondary" disabled={loading || failed || pdfBusy || !rows.length} onClick={() => void download()}><Download className="size-4"/>{pdfBusy ? "Hazırlanıyor…" : "PDF indir"}</Button>
      </div>
      {pdfError && <p role="alert" className="mt-2 text-sm text-destructive">{pdfError}</p>}
    </header>
    {loading ? <p role="status">Kayıtlar yükleniyor…</p> : failed ? <div role="alert" className="rounded-xl border p-4">
      <p>Kayıtlar alınamadı.</p><Button className="mt-2" variant="outline" onClick={retry}>Yeniden dene</Button></div> : <>
      {section !== "takvim" && [...totals].map(([currency, t]) => <section key={currency} className="rounded-2xl border bg-card p-4">
        <h2 className="mb-3 font-semibold">Aylık özet · {currency}</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["Hak ediş", t.earned], ["Avans", t.advance], ["Ödenen", t.paid], ["Kalan", t.earned - t.advance - t.paid]].map(([label, value]) =>
            <div key={String(label)} className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 break-words font-bold tabular-nums">{formatCurrency(Number(value), currency, 2)}</p></div>)}
        </div>
      </section>)}
      {section === "panel" && !totals.size && <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">Bu ay için henüz kayıt bulunmuyor.</p>}
      {section === "panel" && totals.size > 0 && <ApprenticeCharts rows={rows} month={month} days={count}/>}
      {section === "panel" && <div className="grid gap-3 sm:grid-cols-2">
        <a href="#takvim" className="overview-tile rounded-xl border bg-card p-4"><CalendarDays className="mb-2 size-5 text-primary"/><h2 className="font-semibold">Yevmiye takvimi</h2><p className="text-xs text-muted-foreground">Günlük çalışma kayıtları</p></a>
        <a href="#odemeler" className="overview-tile rounded-xl border bg-card p-4"><Wallet className="mb-2 size-5 text-primary"/><h2 className="font-semibold">Ödeme hareketleri</h2><p className="text-xs text-muted-foreground">Avans, ödeme ve kalan tutar</p></a>
      </div>}
      {section !== "panel" && <nav className="grid grid-cols-2 gap-2 rounded-2xl border bg-card p-1.5" aria-label="Yevmiye görünümü">
        <Button asChild variant={section === "takvim" ? "default" : "ghost"}><a href="#takvim"><CalendarDays/>Takvim</a></Button>
        <Button asChild variant={section === "odemeler" ? "default" : "ghost"}><a href="#odemeler"><Wallet/>Hareketler</a></Button>
      </nav>}
      {(section === "takvim" || section === "panel") && <section className="space-y-3 rounded-3xl border bg-card p-3 sm:p-5">
        <h2 className="text-lg font-bold capitalize">{monthLabel}</h2>
        <div className="grid grid-cols-7 gap-1">
          {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map(d => <span key={d} className="text-center text-[10px] text-muted-foreground">{d}</span>)}
          {Array.from({ length: offset }, (_, i) => <span key={"blank" + i}/>)}
          {Array.from({ length: count }, (_, i) => {
            const date = month + "-" + String(i + 1).padStart(2, "0");
            const items = rows.filter(r => r.kind === "payroll" && r.date === date);
            return <button key={date} type="button" aria-pressed={day === date} onClick={() => setDay(date)}
              className={`flex min-h-12 flex-col items-center justify-center rounded-xl border text-sm font-semibold ${day === date ? "border-primary bg-primary/15" : items.length ? "border-emerald-500/40 bg-emerald-500/10" : "bg-background"}`}>
              {i + 1}<span className={`mt-1 size-1.5 rounded-full ${items.length ? "bg-emerald-500" : "bg-transparent"}`}/>
            </button>;
          })}
        </div>
        <p className="text-xs text-muted-foreground">Yeşil nokta çalışma kaydını gösterir. Ayrıntılar için güne dokunun.</p>
        {day && <div className="space-y-2 border-t pt-3"><h3 className="font-semibold">{day.split("-").reverse().join(".")}</h3>
          {rows.filter(r => r.kind === "payroll" && r.date === day).map(renderRow)}
          {!rows.some(r => r.kind === "payroll" && r.date === day) && <p className="text-sm text-muted-foreground">Bu gün için yevmiye kaydı yok.</p>}
        </div>}
      </section>}
      {section === "odemeler" && <section className="space-y-2 rounded-2xl border bg-card p-4"><h2 className="font-semibold">Dönem hareketleri</h2>
        <Input id="personal-record-search" aria-label="Hareketlerde ara" placeholder="Tarih, açıklama veya tutar ara" value={search} onChange={e => setSearch(e.target.value)}/>
        {filtered.filter(r => r.kind !== "job").map(renderRow)}
        {!filtered.some(r => r.kind !== "job") && <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Bu dönem için kayıt yok.</p>}
      </section>}
    </>}
  </div>;
}
