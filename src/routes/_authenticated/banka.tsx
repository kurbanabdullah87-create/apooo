import { drawDocumentHeading, drawSummaryCards } from "@/lib/pdf-layout";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Download, LockKeyhole, Plus, Unlock, Wallet } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, todayISO } from "@/lib/finance";
import { pageHead, useRecords } from "@/lib/work";
import { moneyEvents } from "@/lib/money-events";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { APP_NAME } from "@/config/app";
import { preparePdfText } from "@/lib/pdf-font";
import { drawPdfTable, finishPdfTables, formatPdfMoney, setPdfFont } from "@/lib/pdf-table";
import { saveFile } from "@/lib/file-transfer";
import {
  addInternalBankAccount, bankMethod, bankMovementSource, hasPreviousEncryptedBankVault,
  isManualBankMovement, restorePreviousEncryptedBankVault, syncFinanceMovementsToBankVault,
  transferBankFunds, useAddBankMovement, useBankAccounts, useBankMovements, useBankOwnerId,
  useBankVault, useDeleteBankMovement, useUpdateBankMovement,
  type BankDirection, type BankMethod, type BankMovement, type BankMovementInput, type BankMovementSource,
} from "@/lib/bank";
import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { isNativeSecurityCompromised } from "@/lib/native/androidBridge";

export const Route = createFileRoute("/_authenticated/banka")({ head: () => pageHead("Kasa & Para Akışı", "Nakit kasa ve iç hesaplarınızı yönetin."), component: CashFlow });

const METHOD_LABELS: Record<BankMethod, string> = { nakit: "Nakit", havale: "Havale", kart: "Kart", diğer: "Diğer" };
const SOURCE_LABELS: Record<BankMovementSource, string> = { tahsilat: "Tahsilat", gider: "Gider", elle: "Elle" };
const selectClass = "min-h-10 rounded-xl border bg-background px-3 text-sm";
type DatePeriod = "all" | "today" | "week" | "month" | "custom";

function movementSourceLabel(row: BankMovement) {
  return row.source === "transfer" ? "İç transfer" : SOURCE_LABELS[bankMovementSource(row)];
}

function movementCategory(row: BankMovement) {
  return row.category || (bankMovementSource(row) === "gider" ? row.counterparty : "") || "Kategorisiz";
}

function movementInput(form: FormData, direction: BankDirection): BankMovementInput {
  return {
    direction,
    amount: Number(String(form.get("amount") ?? "").replace(",", ".")),
    date: String(form.get("date") ?? ""),
    counterparty: String(form.get("counterparty") ?? ""),
    description: String(form.get("description") ?? ""),
    category: String(form.get("category") ?? ""),
    method: bankMethod(String(form.get("method") ?? "")),
    note: String(form.get("note") ?? ""),
    customer_id: String(form.get("customer_id") ?? "") || undefined,
    job_id: String(form.get("job_id") ?? "") || undefined,
  };
}

function MethodOptions() {
  return <>{Object.entries(METHOD_LABELS).map(([method, label]) => <option key={method} value={method}>{label}</option>)}</>;
}

function CashFlow() {
  const ownerId = useBankOwnerId();
  const vault = useBankVault(ownerId);
  const customers = useCustomers();
  const transactions = useTransactions();
  const expenses = useExpenses();
  const jobs = useRecords("job", vault.unlocked);
  const offers = useRecords("offer", vault.unlocked);
  const payroll = useRecords("payroll", vault.unlocked);
  const advances = useRecords("advance", vault.unlocked);
  const wages = useRecords("payment", vault.unlocked);
  const stock = useRecords("stock_movement", vault.unlocked);
  const events = useMemo(() => moneyEvents(transactions.data ?? [], expenses.data ?? [], [
    ...(jobs.data ?? []), ...(offers.data ?? []), ...(payroll.data ?? []),
    ...(advances.data ?? []), ...(wages.data ?? []), ...(stock.data ?? []),
  ]), [transactions.data, expenses.data, jobs.data, offers.data, payroll.data, advances.data, wages.data, stock.data]);
  const [unlockPassword, setUnlockPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [protect, setProtect] = useState(false);
  const [unlockFailed, setUnlockFailed] = useState(false);
  const [hasPreviousVault, setHasPreviousVault] = useState(false);
  const [direction, setDirection] = useState<BankDirection>("incoming");
  const [selectedAccount, setSelectedAccount] = useState("");
  const [newAccountName, setNewAccountName] = useState("");
  const [transferFrom, setTransferFrom] = useState("");
  const [transferTo, setTransferTo] = useState("");
  const [movementSearch, setMovementSearch] = useState("");
  const [movementType, setMovementType] = useState<"all" | BankDirection>("all");
  const [period, setPeriod] = useState<DatePeriod>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const accounts = useBankAccounts(ownerId, vault.unlocked);
  const account = accounts.data?.find((item) => item.id === selectedAccount) ?? accounts.data?.[0];
  const currency = account?.currency || "TRY";
  const rows = useBankMovements(ownerId, "all", vault.unlocked);
  const add = useAddBankMovement(ownerId, account?.id);
  const remove = useDeleteBankMovement(ownerId);
  const update = useUpdateBankMovement(ownerId);
  const movements = rows.data ?? [];
  const accountRows = movements.filter((row) => row.account_id === account?.id);
  const categories = [...new Set(accountRows.map(movementCategory))].sort((a, b) => a.localeCompare(b, "tr"));
  const detail = accountRows.find((row) => row.id === detailId);
  const customerNames = new Map((customers.data ?? []).map((customer) => [customer.id, customer.name]));
  const jobNames = new Map((jobs.data ?? []).map((job) => [job.id, String(job.payload.title || "İş")]));
  const today = todayISO();
  const weekStart = new Date(today + "T12:00:00");
  weekStart.setDate(weekStart.getDate() - (weekStart.getDay() + 6) % 7);
  const firstDay = period === "today" ? today : period === "week"
    ? [weekStart.getFullYear(), String(weekStart.getMonth() + 1).padStart(2, "0"), String(weekStart.getDate()).padStart(2, "0")].join("-")
    : period === "month" ? today.slice(0, 7) + "-01" : period === "custom" ? startDate : "";
  const lastDay = period === "custom" ? endDate : period === "all" ? "" : today;
  const dateLabel = firstDay || lastDay
    ? [firstDay ? formatDate(firstDay) : "Başlangıç", lastDay ? formatDate(lastDay) : "Bugüne kadar"].join(" – ")
    : "Tüm tarihler";
  const running = new Map<string, number>();
  let balance = 0;
  for (const row of [...accountRows].reverse()) {
    balance += row.direction === "incoming" ? row.amount : -row.amount;
    running.set(row.id, balance);
  }
  const query = movementSearch.trim().toLocaleLowerCase("tr-TR");
  const visibleRows = accountRows.filter((row) => {
    const date = row.date.slice(0, 10);
    if ((firstDay && date < firstDay) || (lastDay && date > lastDay)) return false;
    if (movementType !== "all" && row.direction !== movementType) return false;
    if (sourceFilter && bankMovementSource(row) !== sourceFilter) return false;
    if (categoryFilter && movementCategory(row) !== categoryFilter) return false;
    if (methodFilter && bankMethod(row.method) !== methodFilter) return false;
    return !query || [row.counterparty, row.description, row.note, movementCategory(row),
      movementSourceLabel(row), customerNames.get(row.customer_id ?? ""), jobNames.get(row.job_id ?? "")]
      .some((value) => value?.toLocaleLowerCase("tr-TR").includes(query));
  });
  const { incoming, outgoing } = visibleRows.reduce((total, row) => {
    total[row.direction] += row.amount;
    return total;
  }, { incoming: 0, outgoing: 0 });
  const closingBalance = running.get(visibleRows[0]?.id ?? "") ?? 0;
  const groups = useMemo(() => {
    const map = new Map<string, typeof movements>();
    for (const row of visibleRows) map.set(row.date.slice(0, 10), [...(map.get(row.date.slice(0, 10)) ?? []), row]);
    return [...map.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [visibleRows]);

  useEffect(() => {
    if (vault.exists === false && ownerId) void vault.create("").catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Kasa oluşturulamadı."));
  }, [ownerId, vault.exists]);
  useEffect(() => {
    if (vault.exists && !vault.passwordProtected && !vault.unlocked) {
      if (isNativeSecurityCompromised() && !window.confirm("Cihaz güvenliği zayıf olabilir. Kasa verisini yine de açmak istiyor musunuz?")) return;
      void vault.unlock("").catch(() => undefined);
    }
  }, [vault.exists, vault.passwordProtected, vault.unlocked, ownerId]);
  useEffect(() => { setProtect(vault.passwordProtected); }, [vault.passwordProtected]);
  useEffect(() => { if (ownerId) void hasPreviousEncryptedBankVault(ownerId).then(setHasPreviousVault).catch(() => setHasPreviousVault(false)); }, [ownerId, vault.unlocked]);
  useEffect(() => { if (account && !selectedAccount) setSelectedAccount(account.id); }, [account, selectedAccount]);
  useEffect(() => () => { if (vault.passwordProtected) vault.lock(); }, [ownerId, vault.passwordProtected]);
  useEffect(() => {
    if (!ownerId || !vault.unlocked || !customers.data || !transactions.data || !expenses.data) return;
    const names = new Map(customers.data.map((customer) => [customer.id, customer.name]));
    const payments = transactions.data.filter((row) => row.kind === "payment").map((row) => ({
      id: row.id, kind: "customer_payment" as const, direction: "incoming" as const,
      counterparty: names.get(row.customer_id) ?? "Cari tahsilat", customer_id: row.customer_id,
      amount: Number(row.amount), date: row.occurred_on, method: row.method, description: row.description,
      job_id: "job_id" in row && typeof row.job_id === "string" ? row.job_id : undefined,
      created_at: "created_at" in row && typeof row.created_at === "string" ? row.created_at : undefined,
    }));
    const outgoingRows = expenses.data.map((row) => ({
      id: row.id, kind: "expense" as const, direction: "outgoing" as const, counterparty: row.category,
      category: row.category, amount: Number(row.amount), date: row.occurred_on, description: row.description,
      customer_id: "customer_id" in row && typeof row.customer_id === "string" ? row.customer_id : undefined,
      job_id: "job_id" in row && typeof row.job_id === "string" ? row.job_id : undefined,
      method: "method" in row && typeof row.method === "string" ? row.method : undefined,
      created_at: "created_at" in row && typeof row.created_at === "string" ? row.created_at : undefined,
    }));
    void syncFinanceMovementsToBankVault(ownerId, [...payments, ...outgoingRows]).then((count) => { if (count) void rows.refetch(); }).catch(() => toast.error("Uygulama kayıtları kasayla eşitlenemedi."));
  }, [ownerId, vault.unlocked, customers.data, transactions.data, expenses.data]);

  const submitMovement = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!account) return void toast.error("Önce bir iç hesap oluşturun.");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    add.mutate({ ...movementInput(form, direction), account_id: account.id }, { onSuccess: () => formElement.reset() });
  };

  const closeDetail = () => { setDetailId(null); setEditing(false); };
  const exportStatement = async () => {
    if (!account || exporting) return;
    setExporting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
      const text = await preparePdfText(doc);
      let y = drawDocumentHeading(doc, {business:{name:APP_NAME}, title:"Kasa ekstresi",
        number:"KASA-" + today, date:today, period:dateLabel}, text);
      const summary = [["Toplam giriş",incoming],["Toplam çıkış",outgoing],["Net",incoming-outgoing],["Son bakiye",closingBalance]] as const;
      y = drawSummaryCards(doc, y, summary.map(([label,amount]) => ({label,value:formatPdfMoney(amount,currency)})), text);
      drawPdfTable(doc, {
        x: 15, y, text,
        columns: [
          { header: "Tarih", width: 22 }, { header: "Kaynak", width: 23 },
          { header: "Kategori / Yöntem", width: 33 }, { header: "Müşteri / Not", width: 50 },
          { header: "Tutar", width: 26, align: "right", currency },
          { header: "Bakiye", width: 26, align: "right", currency },
        ],
        rows: visibleRows.length ? visibleRows.map((row) => [
          formatDate(row.date), movementSourceLabel(row), movementCategory(row) + " · " + METHOD_LABELS[bankMethod(row.method)],
          [customerNames.get(row.customer_id ?? "") || row.counterparty, row.note || row.description].filter(Boolean).join(" · "),
          row.direction === "incoming" ? row.amount : -row.amount, running.get(row.id) ?? 0,
        ]) : [["Kayıt yok", "", "", "", "", ""]],
      });
      finishPdfTables(doc, text);
      await saveFile(doc.output("blob"), "kasa-ekstresi-" + today + ".pdf");
    } catch {
      toast.error("Kasa ekstresi oluşturulamadı.");
    } finally { setExporting(false); }
  };

  const submitAccount = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ownerId) return;
    void addInternalBankAccount(ownerId, newAccountName).then(async () => { setNewAccountName(""); await accounts.refetch(); toast.success("İç hesap eklendi."); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "İç hesap eklenemedi."));
  };
  const submitTransfer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ownerId) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    void transferBankFunds(ownerId, transferFrom || account?.id || "", transferTo, Number(String(form.get("amount") ?? "").replace(",", ".")), String(form.get("date") ?? ""), String(form.get("description") ?? "")).then(async () => { await Promise.all([rows.refetch(), accounts.refetch()]); formElement.reset(); toast.success("Hesaplar arası transfer kaydedildi."); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Transfer kaydedilemedi."));
  };
  const setPasswordProtection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (protect && password !== confirmPassword) return void toast.error("Parolalar eşleşmiyor.");
    if (!protect && !window.confirm("Parola kaldırılacak. Kasa verisi cihaz anahtarıyla şifreli kalır. Devam edilsin mi?")) return;
    const verifyCurrent = protect ? Promise.resolve() : vault.unlock(password);
    void verifyCurrent.then(() => vault.setPasswordProtection(protect ? password : "")).then(() => { setPassword(""); setConfirmPassword(""); toast.success("Kasa koruması güncellendi."); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Kasa koruması güncellenemedi."));
  };

  if (ownerId === undefined || vault.exists === null) return <p className="rounded-[1rem] border border-[color:var(--app-card-outline)] bg-card shadow-[var(--app-card-shadow)] p-6 text-center text-sm text-muted-foreground">Kasa hazırlanıyor…</p>;
  if (!ownerId) return <p className="rounded-[1rem] border border-[color:var(--app-card-outline)] bg-card shadow-[var(--app-card-shadow)] p-6 text-center text-sm">Oturum açmanız gerekiyor.</p>;
  if (!vault.unlocked) return <section className="animate-screen mx-auto max-w-lg space-y-4 rounded-[1rem] border border-[color:var(--app-card-outline)] bg-card p-6 shadow-[var(--app-card-shadow)]"><div className={`grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary ${unlockFailed ? "animate-lock-shake" : ""}`}><LockKeyhole className="size-7"/></div><h1 className="text-xl font-semibold">Kasa kilitli</h1><p className="text-sm text-muted-foreground">Bu kasa yalnızca bu cihazda saklanır ve isteğe bağlı parolayla korunur.</p>{isNativeSecurityCompromised() && <p role="alert" className="text-sm text-amber-700">Cihaz güvenliği zayıf olabilir; kasayı açmadan önce cihazınızı kontrol edin.</p>}<form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void vault.unlock(unlockPassword).then(() => setUnlockPassword("")).catch((error: unknown) => { setUnlockFailed(true); window.setTimeout(() => setUnlockFailed(false), 450); toast.error(error instanceof Error ? error.message : "Kasa açılamadı."); }); }}><Label htmlFor="kasa-unlock">Kasa parolası</Label><Input id="kasa-unlock" type="password" autoComplete="current-password" value={unlockPassword} onChange={(event) => setUnlockPassword(event.target.value)}/><Button className="min-h-12 w-full" disabled={vault.busy}>Kasayı aç</Button></form><p className="text-xs text-destructive">Parola unutulursa kurtarma mümkün değildir; sıfırlama, cihazdaki kasa verilerini siler.</p><Button type="button" variant="ghost" className="min-h-12" onClick={() => { if (window.confirm("Kasa parolasını sıfırlamak mevcut kasa hesaplarını ve hareketlerini bu cihazdan kalıcı olarak siler. Devam edilsin mi?")) void vault.erase().then(() => vault.create("")).then(() => toast.success("Boş kasa oluşturuldu.")); }}>Parolayı unuttum · Kasayı sil ve sıfırla</Button></section>;

  return <main className="animate-screen mx-auto max-w-5xl space-y-5 pb-8">
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div>
        <h2 className="font-semibold">Tüm parasal kayıtlar</h2>
        <p className="text-sm text-muted-foreground">İş, teklif, cari, gider, yevmiye ve stok kayıtları. Hak ediş ve değerler kasa bakiyesine eklenmez.</p>
      </div>
      {events.length ? <div className="divide-y">{events.map(event =>
        <div key={event.key} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div className="min-w-0">
            <p className="break-words font-medium">{event.source} · {event.description}</p>
            <p className="text-xs text-muted-foreground">{event.date} · {event.effect === "cash" ? "Para hareketi" : "Kayıt değeri"}</p>
          </div>
          <span className="font-semibold tabular-nums">{event.currency ? formatPdfMoney(event.amount, event.currency) : new Intl.NumberFormat("tr-TR").format(event.amount) + " · Para birimi belirtilmemiş"}</span>
        </div>)}</div> : <p className="text-sm text-muted-foreground">Parasal kayıt bulunamadı.</p>}
    </section>
    <header className="space-y-2"><p className="text-sm font-semibold text-primary">Kişisel kasa ve gider takibi</p><h1 className="flex items-center gap-2 text-2xl font-bold">Kasa &amp; Para Akışı<span key={vault.unlocked ? "open" : "closed"} className="animate-lock-state rounded-lg bg-primary/10 p-2 text-primary" aria-label={vault.unlocked ? "Kasa açık" : "Kasa kapalı"}>{vault.unlocked ? <Unlock className="size-5"/> : <LockKeyhole className="size-5"/>}</span></h1><p className="rounded-xl border bg-card px-4 py-3 text-sm">Bankacılık hizmeti sunmaz, finansal tavsiye vermez. Kasa ve iç hesaplar bu cihazda şifreli saklanır.</p></header>
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Kasa özeti">
      <Summary label="Toplam giriş" amount={incoming} currency={currency} color="text-emerald-700 dark:text-emerald-300"/>
      <Summary label="Toplam çıkış" amount={outgoing} currency={currency} color="text-rose-700 dark:text-rose-300"/>
      <Summary label="Net" amount={incoming - outgoing} currency={currency} color="text-primary"/>
      <Summary label="Güncel bakiye" amount={closingBalance} currency={currency} color="text-foreground"/>
    </section>
    <section className="space-y-3 rounded-[1rem] border border-[color:var(--app-card-outline)] bg-card shadow-[var(--app-card-shadow)] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Nakit kasa ve iç hesaplar</h2><form className="flex gap-2" onSubmit={submitAccount}><Input aria-label="Yeni iç hesap adı" value={newAccountName} onChange={(event) => setNewAccountName(event.target.value)} placeholder="Yeni hesap adı" maxLength={60}/><Button type="submit" className="min-h-12" disabled={!newAccountName.trim()}><Plus/>İç hesap</Button></form></div><div className="flex flex-wrap gap-2">{(accounts.data ?? []).map((item) => { const balance = movements.filter((row) => row.account_id === item.id).reduce((total, row) => total + (row.direction === "incoming" ? row.amount : -row.amount), 0); return <button key={item.id} type="button" onClick={() => { setSelectedAccount(item.id); setCategoryFilter(""); closeDetail(); }} aria-pressed={account?.id === item.id} className={`min-h-12 rounded-xl border px-4 text-left transition-colors ${account?.id === item.id ? "border-primary bg-primary/10" : "bg-background hover:bg-muted"}`}><span className="block text-sm font-medium">{item.account_name}</span><span className="text-xs font-bold text-muted-foreground tabular-nums">{formatPdfMoney(balance, item.currency || "TRY")}</span></button>; })}</div></section>
    <section className="grid gap-4 lg:grid-cols-2"><section className="space-y-3 rounded-[1rem] border border-[color:var(--app-card-outline)] bg-card shadow-[var(--app-card-shadow)] p-4"><h2 className="font-semibold">Hareket ekle</h2><form onSubmit={submitMovement} className="grid gap-3 sm:grid-cols-2"><div className="flex gap-2 sm:col-span-2"><Button type="button" className="min-h-12 flex-1" variant={direction === "incoming" ? "default" : "outline"} onClick={() => setDirection("incoming")}><ArrowDownLeft/>Giriş</Button><Button type="button" className="min-h-12 flex-1" variant={direction === "outgoing" ? "destructive" : "outline"} onClick={() => setDirection("outgoing")}><ArrowUpRight/>Çıkış</Button></div><Input name="amount" required type="number" min="0.01" step="0.01" placeholder="Tutar (₺)"/><Input name="date" required type="date" defaultValue={todayISO()}/><Input name="counterparty" maxLength={120} placeholder="Açıklama adı (isteğe bağlı)"/><Input name="category" maxLength={80} aria-label="Kategori" placeholder="Kategori (isteğe bağlı)"/>
      <select name="method" className={selectClass} defaultValue="nakit" aria-label="Ödeme yöntemi"><MethodOptions/></select>
      <Textarea name="note" maxLength={500} className="sm:col-span-2" aria-label="Not" placeholder="Not (isteğe bağlı)"/><Button className="min-h-12 sm:col-span-2" disabled={add.isPending}>Hareketi kaydet</Button></form></section>
      <section className="space-y-3 rounded-[1rem] border border-[color:var(--app-card-outline)] bg-card shadow-[var(--app-card-shadow)] p-4"><h2 className="flex items-center gap-2 font-semibold"><ArrowLeftRight className="size-4"/>İç hesaplar arası transfer</h2><form onSubmit={submitTransfer} className="grid gap-3 sm:grid-cols-2"><select className="min-h-12 rounded-xl border bg-background px-3" aria-label="Çıkış hesabı" value={transferFrom || account?.id || ""} onChange={(event) => setTransferFrom(event.target.value)}>{(accounts.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.account_name}</option>)}</select><select className="min-h-12 rounded-xl border bg-background px-3" aria-label="Giriş hesabı" value={transferTo} onChange={(event) => setTransferTo(event.target.value)}><option value="">Hedef hesap seçin</option>{(accounts.data ?? []).filter((item) => item.id !== (transferFrom || account?.id)).map((item) => <option key={item.id} value={item.id}>{item.account_name}</option>)}</select><Input name="amount" required type="number" min="0.01" step="0.01" placeholder="Tutar (₺)"/><Input name="date" required type="date" defaultValue={todayISO()}/><Input name="description" maxLength={500} className="sm:col-span-2" placeholder="Transfer notu (isteğe bağlı)"/><Button className="min-h-12 sm:col-span-2" disabled={(accounts.data?.length ?? 0) < 2}>Transferi kaydet</Button></form></section></section>
    <section className="space-y-4 rounded-[1rem] border border-[color:var(--app-card-outline)] bg-card shadow-[var(--app-card-shadow)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Hareket geçmişi · {account?.account_name ?? "Kasa"}</h2>
        <Button type="button" variant="outline" disabled={!account || exporting || rows.isLoading} onClick={() => void exportStatement()}><Download className="size-4"/>Ekstre PDF</Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <Input type="search" aria-label="Hareketlerde ara" placeholder="Açıklama veya kişi ara" value={movementSearch} onChange={(event) => setMovementSearch(event.target.value)}/>
        <select aria-label="Tarih aralığı" className={selectClass} value={period} onChange={(event) => setPeriod(event.target.value as DatePeriod)}>
          <option value="all">Tüm tarihler</option><option value="today">Bugün</option><option value="week">Bu hafta</option><option value="month">Bu ay</option><option value="custom">Özel tarih</option>
        </select>
        <select aria-label="Hareket yönü" className={selectClass} value={movementType} onChange={(event) => setMovementType(event.target.value as typeof movementType)}>
          <option value="all">Tüm yönler</option><option value="incoming">Girişler</option><option value="outgoing">Çıkışlar</option>
        </select>
        <select aria-label="Hareket kaynağı" className={selectClass} value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)}>
          <option value="">Tüm kaynaklar</option>{Object.entries(SOURCE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select aria-label="Kategori" className={selectClass} value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
          <option value="">Tüm kategoriler</option>{categories.map((category) => <option key={category}>{category}</option>)}
        </select>
        <select aria-label="Ödeme yöntemi" className={selectClass} value={methodFilter} onChange={(event) => setMethodFilter(event.target.value)}>
          <option value="">Tüm yöntemler</option><MethodOptions/>
        </select>
        {period === "custom" && <>
          <Input aria-label="Başlangıç tarihi" type="date" max={endDate || undefined} value={startDate} onChange={(event) => setStartDate(event.target.value)}/>
          <Input aria-label="Bitiş tarihi" type="date" min={startDate || undefined} value={endDate} onChange={(event) => setEndDate(event.target.value)}/>
        </>}
      </div>
      {rows.isLoading ? <div className="shimmer-skeleton h-20 rounded-xl" aria-label="Kayıtlar yükleniyor"/>
        : rows.isError ? <p role="alert" className="text-sm text-destructive">Kasa hareketleri okunamadı.</p>
        : groups.length ? (
          <div className="divide-y divide-border">{groups.map(([date, items]) => (
            <div key={date} className="py-2">
              <h3 className="mb-2 text-xs font-semibold text-muted-foreground">{formatDate(date)}</h3>
              <ul className="divide-y divide-border">{items.map((row) => (
                <li key={row.id}>
                  <button type="button" onClick={() => { setDetailId(row.id); setEditing(false); }} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-2 py-3 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                    <span className="min-w-0">
                      <span className="mb-1 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{movementSourceLabel(row)}</span>
                      <span className="block truncate text-sm font-medium">{customerNames.get(row.customer_id ?? "") || row.counterparty || "Müşteri belirtilmemiş"}</span>
                      <span className="block text-xs text-muted-foreground">{movementCategory(row)} · {METHOD_LABELS[bankMethod(row.method)]}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={"block text-sm font-bold tabular-nums " + (row.direction === "incoming" ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")}>
                        {row.direction === "incoming" ? "+" : "−"}{formatPdfMoney(row.amount, currency)}
                      </span>
                      <span className="text-xs font-bold text-muted-foreground tabular-nums">Bakiye {formatPdfMoney(running.get(row.id) ?? 0, currency)}</span>
                    </span>
                  </button>
                </li>
              ))}</ul>
            </div>
          ))}</div>
        ) : <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{accountRows.length ? "Filtrelerle eşleşen hareket yok." : "Henüz hareket yok."}</p>}
    </section>
    <Sheet open={Boolean(detail)} onOpenChange={(open) => { if (!open) closeDetail(); }}>
      {detail && <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-2xl overflow-y-auto rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Hareket detayı</SheetTitle>
          <SheetDescription>{account?.account_name} · {movementSourceLabel(detail)}</SheetDescription>
        </SheetHeader>
        {editing ? (
          <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            update.mutate({
              id: detail.id,
              input: movementInput(form, form.get("direction") === "outgoing" ? "outgoing" : "incoming"),
            }, { onSuccess: closeDetail });
          }}>
            <select name="direction" aria-label="Yön" className={selectClass} defaultValue={detail.direction}><option value="incoming">Giriş</option><option value="outgoing">Çıkış</option></select>
            <Input name="amount" type="number" min="0.01" step="0.01" required aria-label="Tutar" defaultValue={detail.amount}/>
            <Input name="date" type="date" required aria-label="Tarih" defaultValue={detail.date.slice(0, 10)}/>
            <Input name="counterparty" maxLength={120} aria-label="Karşı taraf" defaultValue={detail.counterparty}/>
            <Input name="category" maxLength={80} aria-label="Kategori" defaultValue={detail.category ?? ""}/>
            <select name="method" aria-label="Ödeme yöntemi" className={selectClass} defaultValue={bankMethod(detail.method)}><MethodOptions/></select>
            <Input name="description" maxLength={500} aria-label="Açıklama" defaultValue={detail.description}/>
            <Textarea name="note" maxLength={500} aria-label="Not" defaultValue={detail.note ?? ""}/>
            <input type="hidden" name="customer_id" value={detail.customer_id ?? ""}/>
            <input type="hidden" name="job_id" value={detail.job_id ?? ""}/>
            <Button type="button" variant="outline" onClick={() => setEditing(false)}>Vazgeç</Button>
            <Button type="submit" disabled={update.isPending}>Kaydet</Button>
          </form>
        ) : (
          <>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm [&>dt]:text-muted-foreground [&>dd]:min-w-0 [&>dd]:break-words">
              <dt>Yön / tutar</dt><dd className="font-bold tabular-nums">{detail.direction === "incoming" ? "Giriş" : "Çıkış"} · {formatPdfMoney(detail.amount, currency)}</dd>
              <dt>Hareket tarihi</dt><dd>{formatDate(detail.date)}</dd>
              <dt>Kayıt zamanı</dt><dd>{Number.isFinite(Date.parse(detail.created_at)) ? new Date(detail.created_at).toLocaleString("tr-TR") : "—"}</dd>
              <dt>Kategori</dt><dd>{movementCategory(detail)}</dd>
              <dt>Yöntem</dt><dd>{METHOD_LABELS[bankMethod(detail.method)]}</dd>
              <dt>Karşı taraf</dt><dd>{detail.counterparty || "—"}</dd>
              <dt>Müşteri</dt><dd>{detail.customer_id ? <Link to="/cari/$id" params={{ id: detail.customer_id }} className="text-primary underline">{customerNames.get(detail.customer_id) || "Bağlı müşteri"}</Link> : "—"}</dd>
              <dt>İş</dt><dd>{detail.job_id ? <Link to="/isler" search={{ job: detail.job_id }} className="text-primary underline">{jobNames.get(detail.job_id) || "Bağlı iş"}</Link> : "—"}</dd>
              <dt>Açıklama</dt><dd>{detail.description || "—"}</dd>
              <dt>Not</dt><dd className="whitespace-pre-wrap">{detail.note || "—"}</dd>
              <dt>Yürüyen bakiye</dt><dd className="font-bold tabular-nums">{formatPdfMoney(running.get(detail.id) ?? 0, currency)}</dd>
            </dl>
            {isManualBankMovement(detail) && <div className="mt-5 flex gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(true)}>Düzenle</Button>
              <Button type="button" variant="destructive" disabled={remove.isPending} onClick={() => {
                if (window.confirm("Bu kasa hareketi silinsin mi?")) remove.mutate(detail.id, { onSuccess: closeDetail });
              }}>Sil</Button>
            </div>}
          </>
        )}
      </SheetContent>}
    </Sheet>
    <section className="rounded-[1rem] border border-[color:var(--app-card-outline)] bg-card shadow-[var(--app-card-shadow)] p-4"><label className="flex min-h-12 items-center gap-3 text-sm font-medium"><input className="size-5 accent-primary" type="checkbox" checked={protect} onChange={(event) => { if (!event.target.checked && !window.confirm("Parola kaldırılacak. Kasa verisi cihaz anahtarıyla şifreli kalır. Devam edilsin mi?")) return; setProtect(event.target.checked); }}/>Kasa Şifresi (İsteğe Bağlı)</label><p className="mt-1 text-xs text-muted-foreground">Açıldığında bu bölüme ve raporlardaki kasa hareketlerine girişte parola sorulur.</p>{protect !== vault.passwordProtected && <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={setPasswordProtection}><Input type="password" autoComplete={protect ? "new-password" : "current-password"} minLength={protect ? 6 : undefined} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={protect ? "Yeni parola (en az 6 karakter)" : "Mevcut parolayı doğrulayın"}/>{protect && <Input type="password" autoComplete="new-password" minLength={6} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Parolayı doğrula"/>}<Button className="min-h-12 sm:col-span-2">{protect ? "Parolayı etkinleştir" : "Parolayı kaldır"}</Button>{protect && <p className="sm:col-span-2 text-xs text-destructive">Parola unutulursa kurtarma mümkün değildir. Sıfırlama mevcut kasa verilerini siler.</p>}</form>}{hasPreviousVault && <Button type="button" variant="outline" className="mt-3 min-h-12" onClick={() => { if (!window.confirm("Önceki şifreli kasa sürümü geri yüklenecek. Geçerli sürüm de yedekte tutulur. Devam edilsin mi?")) return; if (ownerId) void restorePreviousEncryptedBankVault(ownerId).then(() => { vault.lock(); setHasPreviousVault(true); toast.success("Önceki kasa sürümü geri yüklendi. Kasayı yeniden açın."); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Kasa yedeği geri yüklenemedi.")); }}>Önceki şifreli kasa sürümünü geri yükle</Button>}</section>
  </main>;
}

function Summary({ label, amount, currency, color }: { label: string; amount: number; currency: string; color: string }) {
  return <article className="rounded-[1rem] border border-[color:var(--app-card-outline)] bg-card shadow-[var(--app-card-shadow)] p-4">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className={"mt-2 break-words text-xl font-bold tabular-nums " + color}>{formatPdfMoney(amount, currency)}</p>
  </article>;
}
