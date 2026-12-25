import { useState, type FormEvent, type ReactNode } from "react";
import { Award, PiggyBank, Plus, Target } from "lucide-react";
import { toast } from "sonner";
import { SavingsRoundupSettings, useSavingsRoundups } from "@/components/app/SavingsRoundups";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/lib/language";
import { useRecords, useSaveRecord, type WorkRecord } from "@/lib/work";
import { formatSavingsUnit, monthlyContribution, parseSavingsAmount, reachedSavingsGoal, savingsBalance, savingsProgress, savingsToday, type SavingsMovement } from "@/lib/savings-goals";

export const savingsUnits = ["TRY", "USD", "EUR", "GBP", "XAU_GRAM"] as const;
const currencies = savingsUnits;
const money = formatSavingsUnit;

export function GoalCard({ goal, movements, onMovement, children }: {
  goal: Pick<WorkRecord, "id" | "payload">; movements: SavingsMovement[];
  onMovement?: (amount: number, direction: "deposit" | "withdraw") => Promise<void>; children?: ReactNode;
}) {
  const { t } = useLanguage();
  const save = useSaveRecord("savings_movement");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const target = Number(goal.payload.target_minor);
  const currency = String(goal.payload.currency || "TRY");
  const due = String(goal.payload.target_date);
  const saved = savingsBalance(goal.id, movements);
  const progress = savingsProgress(target, saved);
  const monthly = monthlyContribution(target, saved, due, savingsToday());
  const achieved = reachedSavingsGoal(goal.id, target, movements);

  async function addMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const amount = parseSavingsAmount(String(values.get("amount") || ""));
    const direction = values.get("direction") === "withdraw" ? "withdraw" : "deposit";
    if (amount === null) { setError(t("Geçerli bir tutar girin.")); return; }
    if (direction === "withdraw" && amount > saved) { setError(t("Çekilen tutar birikimi aşamaz.")); return; }
    setError("");
    if (sending) return;
    setSending(true);
    try {
      if (onMovement) await onMovement(amount, direction);
      else await save.mutateAsync({ payload: { goal_id: goal.id, amount_minor: amount, direction, date: savingsToday(), currency } });
      if (saved < target && direction === "deposit" && saved + amount >= target)
        toast.success(t("Tebrikler! Birikim hedefine ulaştınız."));
      form.reset();
    } catch { /* Kayıt hatası ilgili işlem tarafından gösterilir. */ }
    finally { setSending(false); }
  }

  return <article className="space-y-3 rounded-2xl border bg-card p-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="break-words font-semibold">{String(goal.payload.name)}</h3>
        <p className="text-sm text-muted-foreground">{t("Hedef tarihi")} · {due}</p>
      </div>
      <Target className="h-5 w-5 shrink-0 text-primary" />
    </div>
    <div role="progressbar" aria-label={t("Hedef ilerlemesi")} aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary" style={{ width: progress + "%" }} />
    </div>
    <p className="text-sm font-medium tabular-nums">{money(saved, currency)} / {money(target, currency)} · %{Math.round(progress)}</p>
    <p className="text-sm text-muted-foreground">{t("Aylık katkı önerisi")} · {money(monthly, currency)}</p>
    {achieved && <p className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold text-primary"><Award className="h-4 w-4" />{t("Hedef tamamlandı rozeti")}</p>}
    <details>
      <summary className="cursor-pointer text-sm font-medium text-primary">{t("Birikim hareketi ekle")}</summary>
      <form onSubmit={addMovement} className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">{t("İşlem")}
          <select name="direction" className="h-10 rounded-md border bg-background px-3">
            <option value="deposit">{t("Para ekle")}</option>
            <option value="withdraw">{t("Para çıkar")}</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">{t("Tutar")}
          <Input name="amount" inputMode="decimal" required placeholder="0,00" />
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={save.isPending || sending}>{t("Kaydet")}</Button>
      </form>
    </details>
    {children}
  </article>;
}

export function SavingsGoals() {
  const { t } = useLanguage();
  const goals = useRecords("savings_goal");
  const records = useRecords("savings_movement");
  const save = useSaveRecord("savings_goal");
  const roundups = useSavingsRoundups();
  const [error, setError] = useState("");
  const movements: SavingsMovement[] = [...(records.data || []).flatMap<SavingsMovement>(({ payload, created_at }) => {
    const direction = payload.direction;
    const amountMinor = Number(payload.amount_minor);
    return typeof payload.goal_id === "string" && (direction === "deposit" || direction === "withdraw") && Number.isSafeInteger(amountMinor) && amountMinor > 0
      ? [{ goalId: payload.goal_id, amountMinor, direction, createdAt: created_at }] : [];
  }), ...roundups.movements];

  async function addGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get("name") || "").trim();
    const target = parseSavingsAmount(String(values.get("target") || ""));
    const due = String(values.get("due") || "");
    const currency = String(values.get("currency") || "TRY");
    if (!name || target === null || !due || due < savingsToday() || !currencies.includes(currency as typeof currencies[number])) {
      setError(t("Hedef adı, geçerli tutar ve gelecek tarih girin."));
      return;
    }
    setError("");
    try {
      await save.mutateAsync({ payload: { name, target_minor: target, target_date: due, currency } });
      form.reset();
    } catch { /* Kayıt hatasını mevcut kayıt bildirimi gösterir. */ }
  }

  return <section className="space-y-4 rounded-3xl border bg-card/50 p-4 sm:p-6">
    <header className="flex items-center gap-2">
      <PiggyBank className="h-5 w-5 text-primary" />
      <h2 className="text-lg font-semibold">{t("Birikim hedefleri")}</h2>
    </header>
    <details>
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium text-primary"><Plus className="h-4 w-4" />{t("Yeni hedef")}</summary>
      <form onSubmit={addGoal} className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">{t("Hedef adı")}<Input name="name" required maxLength={120} /></label>
        <label className="grid gap-1 text-sm">{t("Hedef tutarı")}<Input name="target" required inputMode="decimal" placeholder="0,00" /></label>
        <label className="grid gap-1 text-sm">{t("Hedef tarihi")}<Input name="due" type="date" min={savingsToday()} required /></label>
        <label className="grid gap-1 text-sm">{t("Para birimi")}
          <select name="currency" className="h-10 rounded-md border bg-background px-3">{currencies.map(c => <option key={c} value={c}>{c === "XAU_GRAM" ? t("Gram altın") : c}</option>)}</select>
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={save.isPending}>{t("Hedefi kaydet")}</Button>
      </form>
    </details>
    <SavingsRoundupSettings goals={goals.data || []} state={roundups} />
    {roundups.query.isError && <p role="alert" className="text-sm text-destructive">{t("Otomatik yuvarlama kayıtları yüklenemedi; gösterilen birikim eksik olabilir.")}</p>}
    {goals.isLoading || records.isLoading ? <p className="text-sm text-muted-foreground">{t("Yükleniyor")}</p>
      : goals.isError || records.isError ? <p role="alert" className="text-sm text-destructive">{t("Birikimler yüklenemedi. Tekrar deneyin.")}</p>
      : !goals.data?.length ? <p className="text-sm text-muted-foreground">{t("İlk birikim hedefinizi ekleyin.")}</p>
      : <div className="grid gap-3 md:grid-cols-2">{goals.data.map(goal => <GoalCard key={goal.id} goal={goal} movements={movements} />)}</div>}
  </section>;
}
