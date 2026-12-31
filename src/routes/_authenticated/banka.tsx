import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, LockKeyhole, Plus, Unlock, Wallet } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatTL, todayISO } from "@/lib/finance";
import { pageHead } from "@/lib/work";
import { addInternalBankAccount, hasPreviousEncryptedBankVault, restorePreviousEncryptedBankVault, syncFinanceMovementsToBankVault, transferBankFunds, useAddBankMovement, useBankAccounts, useBankMovements, useBankOwnerId, useBankVault, useDeleteBankMovement, type BankDirection } from "@/lib/bank";
import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { isNativeSecurityCompromised } from "@/lib/native/androidBridge";
import { FinancialActivity } from "@/components/app/FinancialActivity";

export const Route = createFileRoute("/_authenticated/banka")({ head: () => pageHead("Kasa & Para Akışı", "Nakit kasa ve iç hesaplarınızı yönetin."), component: CashFlow });

function CashFlow() {
  const ownerId = useBankOwnerId();
  const vault = useBankVault(ownerId);
  const customers = useCustomers();
  const transactions = useTransactions();
  const expenses = useExpenses();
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
  const accounts = useBankAccounts(ownerId, vault.unlocked);
  const account = accounts.data?.find((item) => item.id === selectedAccount) ?? accounts.data?.[0];
  const rows = useBankMovements(ownerId, "all", vault.unlocked);
  const add = useAddBankMovement(ownerId, account?.id);
  const remove = useDeleteBankMovement(ownerId);
  const movements = rows.data ?? [];
  const accountRows = movements.filter((row) => row.account_id === account?.id);
  const incoming = accountRows.filter((row) => row.direction === "incoming").reduce((total, row) => total + row.amount, 0);
  const outgoing = accountRows.filter((row) => row.direction === "outgoing").reduce((total, row) => total + row.amount, 0);
  const visibleRows = useMemo(() => {
    const query = movementSearch.trim().toLocaleLowerCase("tr-TR");
    return accountRows.filter((row) => {
      if (movementType !== "all" && row.direction !== movementType) return false;
      if (!query) return true;
      return [row.counterparty, row.description, row.source === "expense" ? "gider" : "", row.source === "transfer" ? "transfer" : ""]
        .some((value) => value?.toLocaleLowerCase("tr-TR").includes(query));
    });
  }, [accountRows, movementSearch, movementType]);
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
    const payments = transactions.data.filter((row) => row.kind === "payment").flatMap((row) => {
      const name = names.get(row.customer_id);
      return name ? [{ id: row.id, kind: "customer_payment" as const, direction: "incoming" as const, counterparty: name, customer_id: row.customer_id, amount: Number(row.amount), date: row.occurred_on, ...(row.method ? { method: row.method } : {}), ...(row.description ? { description: row.description } : {}) }] : [];
    });
    const outgoingRows = expenses.data.map((row) => ({ id: row.id, kind: "expense" as const, direction: "outgoing" as const, counterparty: row.category, amount: Number(row.amount), date: row.occurred_on, ...(row.description ? { description: row.description } : {}) }));
    void syncFinanceMovementsToBankVault(ownerId, [...payments, ...outgoingRows]).then((count) => { if (count) void rows.refetch(); }).catch(() => toast.error("Uygulama kayıtları kasayla eşitlenemedi."));
  }, [ownerId, vault.unlocked, customers.data, transactions.data, expenses.data]);

  const submitMovement = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!account) return void toast.error("Önce bir iç hesap oluşturun.");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    void add.mutateAsync({ account_id: account.id, direction, amount: Number(String(form.get("amount") ?? "").replace(",", ".")), date: String(form.get("date") ?? ""), counterparty: String(form.get("counterparty") ?? ""), description: String(form.get("description") ?? "") }).then(() => formElement.reset());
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

  if (ownerId === undefined || vault.exists === null) return <p className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground">Kasa hazırlanıyor…</p>;
  if (!ownerId) return <p className="rounded-2xl border bg-card p-6 text-center text-sm">Oturum açmanız gerekiyor.</p>;
  if (!vault.unlocked) return <section className="animate-screen mx-auto max-w-lg space-y-4 rounded-3xl border bg-card p-6"><div className={`grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary ${unlockFailed ? "animate-lock-shake" : ""}`}><LockKeyhole className="size-7"/></div><div className="web-section-heading"><h1 className="text-xl font-semibold">Kasa kilitli</h1><span data-web-section-art="banka" style={{ display: "none" }} aria-hidden="true" className="web-section-art"/></div><p className="text-sm text-muted-foreground">Bu kasa yalnızca bu cihazda saklanır ve isteğe bağlı parolayla korunur.</p>{isNativeSecurityCompromised() && <p role="alert" className="text-sm text-amber-700">Cihaz güvenliği zayıf olabilir; kasayı açmadan önce cihazınızı kontrol edin.</p>}<form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void vault.unlock(unlockPassword).then(() => setUnlockPassword("")).catch((error: unknown) => { setUnlockFailed(true); window.setTimeout(() => setUnlockFailed(false), 450); toast.error(error instanceof Error ? error.message : "Kasa açılamadı."); }); }}><Label htmlFor="kasa-unlock">Kasa parolası</Label><Input id="kasa-unlock" type="password" autoComplete="current-password" value={unlockPassword} onChange={(event) => setUnlockPassword(event.target.value)}/><Button className="min-h-12 w-full" disabled={vault.busy}>Kasayı aç</Button></form><p className="text-xs text-destructive">Parola unutulursa kurtarma mümkün değildir; sıfırlama, cihazdaki kasa verilerini siler.</p><Button type="button" variant="ghost" className="min-h-12" onClick={() => { if (window.confirm("Kasa parolasını sıfırlamak mevcut kasa hesaplarını ve hareketlerini bu cihazdan kalıcı olarak siler. Devam edilsin mi?")) void vault.erase().then(() => vault.create("")).then(() => toast.success("Boş kasa oluşturuldu.")); }}>Parolayı unuttum · Kasayı sil ve sıfırla</Button></section>;

  return <main className="animate-screen mx-auto max-w-5xl space-y-5 pb-8">
    <header className="space-y-2"><p className="text-sm font-semibold text-primary">Kişisel kasa ve gider takibi</p><div className="web-section-heading"><h1 className="flex items-center gap-2 text-2xl font-bold">Kasa &amp; Para Akışı<span key={vault.unlocked ? "open" : "closed"} className="animate-lock-state rounded-lg bg-primary/10 p-2 text-primary" aria-label={vault.unlocked ? "Kasa açık" : "Kasa kapalı"}>{vault.unlocked ? <Unlock className="size-5"/> : <LockKeyhole className="size-5"/>}</span></h1><span data-web-section-art="banka" style={{ display: "none" }} aria-hidden="true" className="web-section-art"/></div><p className="rounded-xl border bg-card px-4 py-3 text-sm">Bankacılık hizmeti sunmaz, finansal tavsiye vermez. Kasa ve iç hesaplar bu cihazda şifreli saklanır.</p></header>
    <section className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]"><article className="animate-balance rounded-3xl border border-emerald-300/20 bg-gradient-to-br from-emerald-800 to-teal-700 p-5 text-white shadow-lg"><p className="text-sm text-white/75">{account?.account_name ?? "Kasa bakiyesi"}</p><CountUp value={incoming - outgoing}/><p className="mt-2 text-xs text-white/70">Cihazdaki bu hesaba kayıtlı toplam</p></article><Summary label="Gelen" amount={incoming} color="text-emerald-700 dark:text-emerald-300"/><Summary label="Giden" amount={outgoing} color="text-rose-700 dark:text-rose-300"/></section>
    <section className="space-y-3 rounded-2xl border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Nakit kasa ve iç hesaplar</h2><form className="flex gap-2" onSubmit={submitAccount}><Input aria-label="Yeni iç hesap adı" value={newAccountName} onChange={(event) => setNewAccountName(event.target.value)} placeholder="Yeni hesap adı" maxLength={60}/><Button type="submit" className="min-h-12" disabled={!newAccountName.trim()}><Plus/>İç hesap</Button></form></div><div className="flex flex-wrap gap-2">{(accounts.data ?? []).map((item) => { const balance = movements.filter((row) => row.account_id === item.id).reduce((total, row) => total + (row.direction === "incoming" ? row.amount : -row.amount), 0); return <button key={item.id} type="button" onClick={() => setSelectedAccount(item.id)} aria-pressed={account?.id === item.id} className={`min-h-12 rounded-xl border px-4 text-left transition-colors ${account?.id === item.id ? "border-primary bg-primary/10" : "bg-background hover:bg-muted"}`}><span className="block text-sm font-medium">{item.account_name}</span><span className="num text-xs text-muted-foreground">{formatTL(balance)}</span></button>; })}</div></section>
    <section className="grid gap-4 lg:grid-cols-2"><section className="space-y-3 rounded-2xl border bg-card p-4"><h2 className="font-semibold">Hareket ekle</h2><form onSubmit={submitMovement} className="grid gap-3 sm:grid-cols-2"><div className="flex gap-2 sm:col-span-2"><Button type="button" className="min-h-12 flex-1" variant={direction === "incoming" ? "default" : "outline"} onClick={() => setDirection("incoming")}><ArrowDownLeft/>Giriş</Button><Button type="button" className="min-h-12 flex-1" variant={direction === "outgoing" ? "destructive" : "outline"} onClick={() => setDirection("outgoing")}><ArrowUpRight/>Çıkış</Button></div><Input name="amount" required type="number" min="0.01" step="0.01" placeholder="Tutar (₺)"/><Input name="date" required type="date" defaultValue={todayISO()}/><Input name="counterparty" maxLength={120} placeholder="Açıklama adı (isteğe bağlı)"/><Textarea name="description" maxLength={500} className="sm:col-span-2" placeholder="Not (isteğe bağlı)"/><Button className="min-h-12 sm:col-span-2" disabled={add.isPending}>Hareketi kaydet</Button></form></section>
      <section className="space-y-3 rounded-2xl border bg-card p-4"><h2 className="flex items-center gap-2 font-semibold"><ArrowLeftRight className="size-4"/>İç hesaplar arası transfer</h2><form onSubmit={submitTransfer} className="grid gap-3 sm:grid-cols-2"><select className="min-h-12 rounded-xl border bg-background px-3" aria-label="Çıkış hesabı" value={transferFrom || account?.id || ""} onChange={(event) => setTransferFrom(event.target.value)}>{(accounts.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.account_name}</option>)}</select><select className="min-h-12 rounded-xl border bg-background px-3" aria-label="Giriş hesabı" value={transferTo} onChange={(event) => setTransferTo(event.target.value)}><option value="">Hedef hesap seçin</option>{(accounts.data ?? []).filter((item) => item.id !== (transferFrom || account?.id)).map((item) => <option key={item.id} value={item.id}>{item.account_name}</option>)}</select><Input name="amount" required type="number" min="0.01" step="0.01" placeholder="Tutar (₺)"/><Input name="date" required type="date" defaultValue={todayISO()}/><Input name="description" maxLength={500} className="sm:col-span-2" placeholder="Transfer notu (isteğe bağlı)"/><Button className="min-h-12 sm:col-span-2" disabled={(accounts.data?.length ?? 0) < 2}>Transferi kaydet</Button></form></section></section>
    <section className="space-y-3 rounded-2xl border bg-card p-4"><h2 className="font-semibold">Hareket geçmişi · {account?.account_name ?? "Kasa"}</h2><div className="grid gap-2 sm:grid-cols-[1fr_180px]"><Input aria-label="Hareketlerde ara" placeholder="Açıklama veya kişi ara" value={movementSearch} onChange={(event) => setMovementSearch(event.target.value)}/><select aria-label="Hareket türü" className="min-h-12 rounded-xl border bg-background px-3 text-sm" value={movementType} onChange={(event) => setMovementType(event.target.value as "all" | BankDirection)}><option value="all">Tüm hareketler</option><option value="incoming">Girişler</option><option value="outgoing">Çıkışlar</option></select></div>{rows.isLoading ? <p className="text-sm text-muted-foreground">Kayıtlar yükleniyor…</p> : groups.length ? <div className="space-y-5">{groups.map(([date, items]) => <div key={date}><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{formatDate(date)}</h3><ul className="divide-y">{items.map((row, index) => <li key={row.id} style={{ animationDelay: `${index * 30}ms` }} className="animate-row flex min-h-12 items-center justify-between gap-3 py-2"><div className="min-w-0"><p className="truncate text-sm font-medium">{row.counterparty || row.description || (row.source === "expense" ? "Gider" : "Kasa hareketi")}</p><p className="truncate text-xs text-muted-foreground">{row.description || "Açıklama yok"}</p></div><div className="flex items-center gap-2"><span className={`num whitespace-nowrap text-sm font-semibold ${row.direction === "incoming" ? "text-emerald-700 dark:text-emerald-300" : row.source === "transfer" ? "text-sky-700 dark:text-sky-300" : "text-rose-700 dark:text-rose-300"}`}>{row.direction === "incoming" ? "+" : "−"}{formatTL(row.amount)}</span>{row.source === "manual" && <Button size="icon" variant="ghost" className="min-h-12 min-w-12" aria-label="Hareketi sil" onClick={() => remove.mutate(row.id)}>×</Button>}</div></li>)}</ul></div>)}</div> : <div className="grid min-h-44 place-items-center rounded-2xl border border-dashed p-5 text-center"><div><span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"><Wallet className="size-7"/></span><p className="mt-3 font-medium">{accountRows.length ? "Aramanızla eşleşen hareket yok" : "Henüz hareket yok"}</p><p className="mt-1 text-sm text-muted-foreground">{accountRows.length ? "Aramayı veya hareket filtresini değiştirebilirsiniz." : "İlk giriş, çıkış veya iç hesap transferinizi ekleyin."}</p></div></div>}</section>
    <section className="rounded-2xl border bg-card p-4"><label className="flex min-h-12 items-center gap-3 text-sm font-medium"><input className="size-5 accent-primary" type="checkbox" checked={protect} onChange={(event) => { if (!event.target.checked && !window.confirm("Parola kaldırılacak. Kasa verisi cihaz anahtarıyla şifreli kalır. Devam edilsin mi?")) return; setProtect(event.target.checked); }}/>Kasa Şifresi (İsteğe Bağlı)</label><p className="mt-1 text-xs text-muted-foreground">Açıldığında bu bölüme ve raporlardaki kasa hareketlerine girişte parola sorulur.</p>{protect !== vault.passwordProtected && <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={setPasswordProtection}><Input type="password" autoComplete={protect ? "new-password" : "current-password"} minLength={protect ? 6 : undefined} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={protect ? "Yeni parola (en az 6 karakter)" : "Mevcut parolayı doğrulayın"}/>{protect && <Input type="password" autoComplete="new-password" minLength={6} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Parolayı doğrula"/>}<Button className="min-h-12 sm:col-span-2">{protect ? "Parolayı etkinleştir" : "Parolayı kaldır"}</Button>{protect && <p className="sm:col-span-2 text-xs text-destructive">Parola unutulursa kurtarma mümkün değildir. Sıfırlama mevcut kasa verilerini siler.</p>}</form>}{hasPreviousVault && <Button type="button" variant="outline" className="mt-3 min-h-12" onClick={() => { if (!window.confirm("Önceki şifreli kasa sürümü geri yüklenecek. Geçerli sürüm de yedekte tutulur. Devam edilsin mi?")) return; if (ownerId) void restorePreviousEncryptedBankVault(ownerId).then(() => { vault.lock(); setHasPreviousVault(true); toast.success("Önceki kasa sürümü geri yüklendi. Kasayı yeniden açın."); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Kasa yedeği geri yüklenemedi.")); }}>Önceki şifreli kasa sürümünü geri yükle</Button>}</section>
    <FinancialActivity />
  </main>;
}

function CountUp({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setDisplay(value); return; }
    const started = performance.now();
    let frame = 0;
    const update = (now: number) => { const progress = Math.min(1, (now - started) / 400); setDisplay(value * progress); if (progress < 1) frame = requestAnimationFrame(update); };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <p className="num mt-2 text-3xl font-bold tracking-tight">{formatTL(display)}</p>;
}

function Summary({ label, amount, color }: { label: string; amount: number; color: string }) { return <article className="rounded-2xl border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className={`num mt-2 text-xl font-bold ${color}`}>{formatTL(amount)}</p></article>; }
