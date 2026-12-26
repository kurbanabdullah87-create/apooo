import { buildSafeCsv } from "@/lib/csv";
import { downloadReportWorkbook } from "@/lib/report-export";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { APP_NAME } from "@/config/app";
import { useEffect, useMemo, useState } from "react";
import {
  Pencil,
  Plus,
  Banknote,
  Download,
  MessageCircle,
  ArrowLeft,
  Phone,
  MapPin,
  Copy,
  Mail,
  Trash2,
  DownloadCloud,
  BriefcaseBusiness,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CustomerForm } from "@/components/app/forms/CustomerForm";
import { TransactionForm } from "@/components/app/forms/TransactionForm";
import { MessageSheet } from "@/components/app/MessageSheet";
import { useCustomers, useTransactions, useUndoableDelete } from "@/lib/data";
import { customerBalance, customerRestriction, formatDate, formatTL, todayISO, type Tx } from "@/lib/finance";
import { buildReceipt, shareOrDownload } from "@/lib/receipt";
import { pageHead, useRecords, useSaveRecord } from "@/lib/work";
import { buildStatementText } from "@/lib/statement";
import { preparePdfText } from "@/lib/pdf-font";
import { drawCustomerStatement, loadPdfLogo } from "@/lib/pdf-layout";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { saveFile } from "@/lib/file-transfer";
import { openWhatsApp } from "@/lib/templates";
import { useMe } from "@/hooks/use-me";
import { CustomerJobPhotos } from "@/components/app/CustomerJobPhotos";
export const Route = createFileRoute("/_authenticated/cari/$id")({
  head: () => pageHead("Müşteri Hesap dökümü", "Müşteri hesabı, parçalı tahsilatlar ve makbuzlar."),
  component: CustomerDetail,
});
export function CustomerDetail() {
  const { id } = Route.useParams();
  const customers = useCustomers();
  const txs = useTransactions();
  const deleteCustomer = useUndoableDelete("customers");
  const settings = useRecords("settings");
  const { activeProfile } = useBusinessProfile();
  const jobs = useRecords("job");
  const jobRows = jobs.data;
  const saveJob = useSaveRecord("job");
  const me = useMe();
  const navigate = useNavigate();
  const c = customers.data?.find((c) => c.id === id);
  const rows = useMemo(() => (txs.data ?? []).filter((t) => t.customer_id === id), [txs.data, id]);
  const balance = customerBalance(rows);
  const credit = customerRestriction(c ?? {}, rows);
  const lastJob = useMemo(() => (jobRows ?? []).reduce<(typeof jobRows extends (infer T)[] | undefined ? T : never) | undefined>((latest, job) => {
    if (job.payload.customer_id !== id) return latest;
    return !latest || String(job.payload.date ?? job.created_at) > String(latest.payload.date ?? latest.created_at) ? job : latest;
  }, undefined), [jobRows, id]);
  const customerValue = useMemo(() => {
    const customerJobs = (jobs.data ?? []).filter((job) => job.payload.customer_id === id && job.payload.status !== "İptal");
    const ticketValues = customerJobs.map((job) => Number(job.payload.price ?? 0) || Number(job.payload.hourly_rate ?? 0) * Number(job.payload.planned_hours ?? 0)).filter((value) => value > 0);
    const lifetimeYears = Math.max(1, (customers.data ?? []).length ? (customers.data ?? []).reduce((sum, customer) => sum + Math.max(1, (Date.now() - new Date(customer.created_at).getTime()) / (365.25 * 86_400_000)), 0) / (customers.data ?? []).length : 1);
    const avgTicket = ticketValues.length ? ticketValues.reduce((sum, value) => sum + value, 0) / ticketValues.length : 0;
    const annualFrequency = customerJobs.length / lifetimeYears;
    const jobsByCustomer = new Map<string, typeof customerJobs>();
    for (const job of jobs.data ?? []) {
      const customerId = String(job.payload.customer_id ?? "");
      if (!customerId || job.payload.status === "İptal") continue;
      const related = jobsByCustomer.get(customerId) ?? [];
      related.push(job);
      jobsByCustomer.set(customerId, related);
    }
    const lifetimeValues = (customers.data ?? []).map((customer) => {
      const related = jobsByCustomer.get(customer.id) ?? [];
      const amounts = related.map((job) => Number(job.payload.price ?? 0) || Number(job.payload.hourly_rate ?? 0) * Number(job.payload.planned_hours ?? 0)).filter((value) => value > 0);
      const years = Math.max(1, (Date.now() - new Date(customer.created_at).getTime()) / (365.25 * 86_400_000));
      return amounts.length ? amounts.reduce((sum, value) => sum + value, 0) / amounts.length * (related.length / years) * lifetimeYears : 0;
    }).filter((value) => value > 0);
    const averageLifetimeValue = lifetimeValues.length ? lifetimeValues.reduce((sum, value) => sum + value, 0) / lifetimeValues.length : 0;
    return { estimate: avgTicket * annualFrequency * lifetimeYears, averageLifetimeValue, jobs: customerJobs.length };
  }, [customers.data, jobs.data, id]);
  const [edit, setEdit] = useState(false);
  const [kind, setKind] = useState<"debt" | "payment">("debt");
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<"all" | "debt" | "payment">("all");
  const [exportingStatement, setExportingStatement] = useState(false);
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [compactProfile, setCompactProfile] = useState(false);
  useEffect(() => {
    const update = () => setCompactProfile(window.scrollY > 72);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  async function receipt(tx: Tx) {
    if (!c) return;
    setBusy(true);
    try {
      setFile(
        await buildReceipt({
          business: String(settings.data?.[0]?.payload.business ?? APP_NAME),
          profile: settings.data?.[0]?.payload,
          customer: c,
          tx,
          balance,
        }),
      );
      toast.success("Makbuz hazır");
    } catch {
      toast.error("Makbuz oluşturulamadı");
    } finally {
      setBusy(false);
    }
  }
  if (!c)
    return (
      <p className="py-8 text-muted-foreground">
        {customers.isLoading ? "Yükleniyor…" : "Müşteri bulunamadı."}
      </p>
    );
  const last = rows[0];
  const totalDebt = rows.filter((tx) => tx.kind === "debt").reduce((sum, tx) => sum + Number(tx.amount), 0);
  const totalPaid = rows.filter((tx) => tx.kind === "payment").reduce((sum, tx) => sum + Number(tx.amount), 0);
  const customerFileName = c.name.trim().replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-|-$/g, "") || "musteri";
  const customerJobs = (jobRows ?? []).filter((job) => job.payload.customer_id === id && job.payload.status !== "İptal")
    .sort((a, b) => String(b.payload.date ?? b.created_at).localeCompare(String(a.payload.date ?? a.created_at)));
  const visibleRows = ledgerFilter === "all" ? rows : rows.filter((tx) => tx.kind === ledgerFilter);
  async function downloadStatementPdf() {
    if (!c || exportingStatement) return;
    setExportingStatement(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
      const text = await preparePdfText(doc);
      const profile = settings.data?.[0]?.payload;
      const business = {
        name: activeProfile?.name || String(profile?.business || APP_NAME),
        phone: activeProfile?.phone || String(profile?.phone || ""),
        address: String(profile?.address || ""),
        taxNo: String(profile?.taxNo || ""),
        logo: await loadPdfLogo(activeProfile?.logo_url || String(profile?.logo_url || "")),
      };
      drawCustomerStatement(doc, { business, customer: c, customerId: c.id, rows, date: todayISO() }, text);
      await saveFile(doc.output("blob"), customerFileName + "-hesap-ekstresi.pdf");
    } catch {
      toast.error("Hesap ekstresi oluşturulamadı.");
    } finally {
      setExportingStatement(false);
    }
  }

  function downloadStatement(format: "csv" | "xlsx" = "csv") {
    if (format === "xlsx") {
      let running = 0;
      const entries = [...rows].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on)).map(tx => {
        const debt = tx.kind === "debt" ? Number(tx.amount) : 0;
        const paid = tx.kind === "payment" ? Number(tx.amount) : 0;
        running = Math.round((running + debt - paid) * 100) / 100;
        return [tx.occurred_on, tx.description ?? "", tx.method ?? "", debt, paid, running];
      });
      void downloadReportWorkbook("Cari hesap ekstresi", customerFileName + "-ekstre",
        [{label:"Tarih",width:22,kind:"date"},{label:"Açıklama",width:48},{label:"Yöntem",width:22},
         {label:"Borç",width:24,kind:"money",aggregate:"sum"},{label:"Alacak",width:24,kind:"money",aggregate:"sum"},
         {label:"Bakiye",width:24,kind:"money",aggregate:"last"}], entries,
        {business:{name:activeProfile?.name || String(settings.data?.[0]?.payload.business || APP_NAME)},
         groupBy:2, summary:[{label:"Toplam borç",value:totalDebt,kind:"money",detailColumn:3},
          {label:"Tahsilat",value:totalPaid,kind:"money",detailColumn:4},
          {label:"Kalan bakiye",value:balance,kind:"money",detailColumn:5}]});
      return;
    }
    const csv = buildSafeCsv([["Tarih", "Tür", "Açıklama", "Yöntem", "Tutar"],
      ...rows.map(tx => [tx.occurred_on, tx.kind === "debt" ? "Borç" : "Tahsilat", tx.description ?? "", tx.method ?? "", String(tx.amount)])]);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cari-hesap dökümü-${customerFileName}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("Cari hesap dökümü indirildi.");
  }
  const vars = {
    "Müşteri Adı": c.name,
    Tarih: formatDate(last?.occurred_on ?? todayISO()),
    "Kalan Tutar": formatTL(balance),
    "Toplam Tutar": formatTL(
      rows.filter((t) => t.kind === "debt").reduce((s, t) => s + t.amount, 0),
    ),
    "Ödenen Tutar": formatTL(last?.kind === "payment" ? last.amount : 0),
    "İş Türü": last?.description ?? "",
    "İş Detayı": last?.description ?? "",
    "Malzeme Tutarı": formatTL(last?.material_cost ?? 0),
    "İşçilik Tutarı": formatTL((last?.amount ?? 0) - (last?.material_cost ?? 0)),
  };
  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm">
        <Link to="/cari">
          <ArrowLeft />
          Cari hesaplar
        </Link>
      </Button>
      <div className={compactProfile ? "sticky top-14 z-20 flex items-start justify-between gap-3 rounded-2xl border bg-background/90 px-3 py-2 shadow-md transition-all duration-200" : "sticky top-14 z-20 flex items-start justify-between gap-3 rounded-2xl border bg-background/90 px-3 py-4 transition-all duration-200"}>
        <div className="min-w-0">
          <h1 className={compactProfile ? "break-words text-lg font-bold transition-all duration-200" : "break-words text-2xl font-bold transition-all duration-200"}>{c.name}</h1>
          <p className={compactProfile ? "h-0 overflow-hidden text-sm text-muted-foreground opacity-0 transition-all duration-200" : "text-sm text-muted-foreground opacity-100 transition-all duration-200"}>{"★".repeat(c.rating ?? 0)}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Müşteriyi düzenle"
          onClick={() => setEdit(true)}
        >
          <Pencil />
        </Button>
      </div>
      <section aria-label="Tahmini müşteri yaşam boyu değeri" className="rounded-2xl border border-emerald-500/25 bg-card p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Müşteri değeri · tahmini</p>
        <p className="num mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-300">{formatTL(customerValue.estimate)}</p>
        <p className="mt-1 text-xs text-muted-foreground">Tüm müşterilerin ortalama tahmini değeri: {formatTL(customerValue.averageLifetimeValue)} · {customerValue.jobs} kayıtlı iş</p>
        {customerValue.averageLifetimeValue > 0 && customerValue.estimate >= customerValue.averageLifetimeValue * 2 && <span className="mt-2 inline-flex rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">⭐ Yüksek değerli müşteri</span>}
        <p className="mt-2 text-[10px] text-muted-foreground">Kayıtlı iş fiyatı ve müşteri hesabı açılış süresinden türetilen yaklaşık göstergedir; gelecek gelir garantisi değildir.</p>
      </section>
      <section aria-label="Cari finans özeti" className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border bg-card p-3"><p className="text-[11px] text-muted-foreground">Toplam borç</p><p className="num mt-1 text-sm font-bold text-warning">{formatTL(totalDebt)}</p></div>
        <div className="rounded-2xl border bg-card p-3"><p className="text-[11px] text-muted-foreground">Toplam tahsilat</p><p className="num mt-1 text-sm font-bold text-success">{formatTL(totalPaid)}</p></div>
        <div className="rounded-2xl border bg-card p-3"><p className="text-[11px] text-muted-foreground">Hareket</p><p className="num mt-1 text-sm font-bold">{rows.length}</p></div>
      </section>
      <p className="break-words text-sm text-muted-foreground">{c.address}</p>
      {c.email && <Button asChild variant="outline" size="sm"><a href={`mailto:${c.email}`}><Mail />{c.email}</a></Button>}
      <p className="text-sm">{c.notes}</p>
      <div className="flex flex-wrap gap-2">
        {c.phone && (
          <>
            <Button asChild variant="outline" size="sm">
              <a href={`tel:${c.phone}`}>
                <Phone className="customer-contact-icon" />
                {c.phone}
              </a>
            </Button>
            <Button variant="outline" size="sm" onClick={() => openWhatsApp(c.phone!, buildStatementText({ customer: c, txs: rows, profile: settings.data?.[0]?.payload }))}>
              <MessageCircle className="customer-contact-icon" />
              Hesap dökümüyi WhatsApp'a gönder
            </Button>
            <Button variant="outline" size="sm" onClick={() => setMessage(true)}>
              <MessageCircle className="customer-contact-icon" />
              Mesaj gönder
            </Button>
          </>
        )}
        {c.address && (
          <Button asChild variant="outline" size="sm">
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin />
              Adres
            </a>
          </Button>
        )}
      </div>
      <div className="border-y py-5">
        <p className="text-sm text-muted-foreground">Kalan bakiye</p>
        <p className="num text-3xl text-warning">{formatTL(balance)}</p>
      </div>
      <div className="flex gap-2">
        <Button
          onClick={() => {
            setKind("debt");
            setOpen(true);
          }}
        >
          <Plus />
          Borç
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setKind("payment");
            setOpen(true);
          }}
        >
          <Banknote />
          Tahsilat
        </Button>
      </div>
      {lastJob && <Button variant="outline" className="h-12 w-full" disabled={saveJob.isPending || credit.blocked} onClick={() => {
        saveJob.mutate({ owner_id: lastJob.owner_id, payload: { ...lastJob.payload, customer_id: id, date: todayISO(), status: "Bekliyor", seconds: 0, started_at: null, billed: false, appointment_id: null, override_reason: "" } }, { onSuccess: () => { toast.success("Son işin bilgileri yeni işe kopyalandı."); void navigate({ to: "/isler" }); } });
      }}><Copy/>Son işlemi tekrar et</Button>}
      {(customerJobs.length > 0 || rows.length > 0) && <section className="space-y-3 rounded-2xl border bg-card p-4" aria-label="Müşteri geçmişi">
        <h2 className="flex items-center gap-2 font-semibold"><BriefcaseBusiness className="size-4 text-primary"/>Müşteri geçmişi</h2>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">İş sayısı</p><p className="num text-lg font-semibold">{customerJobs.length}</p></div>
          <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Tahsilat sayısı</p><p className="num text-lg font-semibold">{rows.filter(row => row.kind === "payment").length}</p></div>
        </div>
        {customerJobs.length > 0 && <details open><summary className="cursor-pointer py-2 text-sm font-semibold">İş geçmişi</summary>
          <div className="divide-y">{customerJobs.map(job => <button type="button" key={job.id} onClick={() => void navigate({ to: "/isler", search: { job: job.id } })} className="flex min-h-14 w-full items-center gap-3 py-2 text-left text-sm hover:bg-secondary/40">
            <span className="min-w-0 flex-1"><span className="block break-words font-medium">{String(job.payload.title ?? job.payload.workplace_name ?? "İş kaydı")}</span><span className="block text-xs text-muted-foreground">{formatDate(String(job.payload.date ?? job.created_at))} · {String(job.payload.status ?? "Bekliyor")}</span></span>
            <span className="num font-semibold">{formatTL(Number(job.payload.price ?? 0))}</span>
          </button>)}</div>
          <Button variant="ghost" size="sm" onClick={() => void navigate({ to: "/isler" })}>İşler ekranını aç</Button>
        </details>}
        <CustomerJobPhotos jobs={customerJobs}/>
        {rows.length > 0 && <details><summary className="cursor-pointer py-2 text-sm font-semibold">Son finans hareketleri</summary>
          <div className="divide-y">{[...rows].sort((a,b) => b.occurred_on.localeCompare(a.occurred_on)).slice(0, 10).map(row => <div key={row.id} className="flex items-center gap-2 py-3 text-sm"><span className="flex-1">{row.kind === "payment" ? "Tahsilat" : "Borç"} · {formatDate(row.occurred_on)}</span><span className="num font-semibold">{formatTL(Number(row.amount))}</span></div>)}</div>
        </details>}
      </section>}
      {credit.blocked && <p role="alert" className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">Cari kilidi açık. Yeni iş için önce tahsilat alın veya iş ekranında gerekçeli yönetici istisnası girin.</p>}
      {file && (
        <Button className="w-full" onClick={() => void shareOrDownload(file)}>
          <Download />
          Makbuzu indir / paylaş
        </Button>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Hesap dökümü</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void downloadStatementPdf()} disabled={txs.isLoading || txs.isError || exportingStatement}><Download className="size-4"/>Hesap ekstresi PDF</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => downloadStatement("xlsx")} disabled={!rows.length}>Excel indir</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => downloadStatement()} disabled={!rows.length}><DownloadCloud className="size-4"/>CSV indir</Button>
        </div>
      </div>
      <div role="group" aria-label="Hesap dökümü hareket filtresi" className="flex gap-1 rounded-xl border bg-card p-1">{([ ["all", "Tümü"], ["debt", "Borçlar"], ["payment", "Tahsilatlar"] ] as const).map(([key, label]) => <button type="button" key={key} aria-pressed={ledgerFilter === key} onClick={() => setLedgerFilter(key)} className={`min-h-9 flex-1 rounded-lg px-2 text-xs font-semibold transition ${ledgerFilter === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"}`}>{label}</button>)}</div>
      {visibleRows.map((t, index) => (
        <div className="relative flex items-center gap-3 border-b py-3 pl-7 before:absolute before:bottom-0 before:left-2 before:top-0 before:border-l before:border-dashed before:border-muted-foreground/30" key={t.id}>
          <span aria-hidden="true" className={`absolute left-[5px] top-5 size-2 rounded-full ring-2 ring-background ${index === 0 ? "bg-primary " : "bg-muted-foreground/50"}`}/>
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm">
              {t.description || (t.kind === "debt" ? "İş ücreti" : "Tahsilat")}
            </p>
            <p className="text-xs text-muted-foreground">
              {formatDate(t.occurred_on)} · {t.method ?? "Borç"}
            </p>
          </div>
          <span className={`num text-sm ${t.kind === "debt" ? "text-warning" : "text-success"}`}>
            {t.kind === "debt" ? "+" : "−"}
            {formatTL(t.amount)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            title="Makbuz oluştur"
            aria-label="Makbuz oluştur"
            disabled={busy}
            onClick={() => void receipt(t)}
          >
            <Download />
          </Button>
        </div>
      ))}
      {!visibleRows.length && <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{rows.length ? "Bu filtrede hareket yok." : "Henüz işlem yok."}</p>}
      <Button type="button" variant="ghost" className="w-full text-destructive" onClick={() => { deleteCustomer(id, `${c.name} için silme işlemi başlatıldı.`); void navigate({ to: "/cari" }); }}><Trash2 className="size-4"/>Müşteriyi sil</Button>
      <CustomerForm open={edit} onOpenChange={setEdit} customer={c} />
      <TransactionForm open={open} onOpenChange={setOpen} customerId={id} defaultKind={kind} />
      <MessageSheet open={message} onOpenChange={setMessage} phone={c.phone ?? ""} vars={vars} />
    </div>
  );
}
