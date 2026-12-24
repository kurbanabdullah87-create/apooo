import { createFileRoute } from "@tanstack/react-router";
import { useStructuredDraft } from "@/lib/form-draft";
import { useMemo, useState, type FormEvent } from "react";
import { CalendarClock, Check, Pause, Play, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCustomers, useExpenses, useTransactions, useUpsert } from "@/lib/data";
import { formatTL, todayISO, type ExpenseCategory } from "@/lib/finance";
import {
  dueOccurrences,
  monthlyRecurringAmount,
  nextRecurringDate,
  type RecurringFrequency,
} from "@/lib/recurring";
import { pageHead, useRecords, useSaveRecord, type WorkRecord } from "@/lib/work";
import { useLanguage } from "@/lib/language";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/tekrarlayan")({
  head: () =>
    pageHead("Tekrarlayan İşlemler", "Düzenli giderleri ve gelirleri onaylayarak kaydedin."),
  component: RecurringPage,
});
type RepeatKind = "expense" | "income";
type RepeatRow = WorkRecord & {
  payload: WorkRecord["payload"] & {
    recurring?: boolean;
    title?: string;
    amount?: number;
    kind?: RepeatKind;
    category?: ExpenseCategory;
    frequency?: RecurringFrequency;
    interval?: number;
    next_due?: string;
    customer_id?: string;
    customer_name?: string;
    active?: boolean;
  };
};
const categories: ExpenseCategory[] = ["yakit", "yemek", "hirdavat", "vergi", "diger"];

function RecurringPage() {
  const { t } = useLanguage();
  const templateQuery = useRecords("job_template");
  const templates = useMemo(
    () =>
      ((templateQuery.data ?? []) as RepeatRow[]).filter((row) => row.payload.recurring === true),
    [templateQuery.data],
  );
  const transactions = useTransactions();
  const expenses = useExpenses();
  const customers = useCustomers();
  const saveTemplate = useSaveRecord("job_template");
  const saveFinance = useUpsert("expenses", { insertOnly: true });
  const saveIncome = useUpsert("transactions", { insertOnly: true });
  const [form, setForm] = useState({
    title: "",
    amount: "",
    kind: "expense" as RepeatKind,
    category: "diger" as ExpenseCategory,
    frequency: "monthly" as RecurringFrequency,
    interval: "1",
    nextDue: todayISO(),
    customerId: "",
  });
  const draft = useStructuredDraft(true, "Tekrarlayan işlem", form, setForm);
  const ready =
    !templateQuery.isLoading &&
    !transactions.isLoading &&
    !expenses.isLoading &&
    !customers.isLoading;
  const fixedLoad = templates
    .filter((row) => row.payload.active !== false && row.payload.kind === "expense")
    .reduce(
      (sum, row) =>
        sum +
        monthlyRecurringAmount(
          Number(row.payload.amount ?? 0),
          row.payload.frequency ?? "monthly",
          Number(row.payload.interval ?? 1),
        ),
      0,
    );
  const customerRows = customers.data ?? [];
  const today = todayISO();

  const createTemplate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(form.amount);
    const interval = Number(form.interval);
    if (
      !form.title.trim() ||
      !(amount > 0) ||
      !Number.isInteger(interval) ||
      interval < 1 ||
      interval > 24
    ) {
      toast.error(t("Başlık, tutar ve dönem aralığını kontrol edin."));
      return;
    }
    const customer = customerRows.find((row) => row.id === form.customerId);
    if (form.kind === "income" && !customer) {
      toast.error(t("Düzenli gelir için müşteri seçin."));
      return;
    }
    await saveTemplate.mutateAsync({
      payload: {
        recurring: true,
        title: form.title.trim(),
        amount,
        kind: form.kind,
        category: form.category,
        frequency: form.frequency,
        interval,
        next_due: form.nextDue,
        customer_id: customer?.id ?? "",
        customer_name: customer?.name ?? "",
        active: true,
      },
    });
    draft.clear();
    setForm((current) => ({ ...current, title: "", amount: "", customerId: "" }));
  };

  const confirmDue = async (row: RepeatRow) => {
    const due = String(row.payload.next_due ?? "");
    const kind = row.payload.kind ?? "expense";
    const marker = `[saha-repeat:${row.id}:${due}]`;
    const description = `${String(row.payload.title ?? t("Düzenli kayıt"))} ${marker}`;
    if (kind === "expense") {
      const duplicate = (expenses.data ?? []).some((expense) =>
        expense.description?.includes(marker),
      );
      if (!duplicate)
        await saveFinance.mutateAsync({
          category: categories.includes(row.payload.category as ExpenseCategory)
            ? row.payload.category
            : "diger",
          amount: Number(row.payload.amount ?? 0),
          occurred_on: due,
          description,
        });
    } else {
      const duplicate = (transactions.data ?? []).some((transaction) =>
        transaction.description?.includes(marker),
      );
      if (!duplicate)
        await saveIncome.mutateAsync({
          customer_id: String(row.payload.customer_id ?? ""),
          kind: "payment",
          amount: Number(row.payload.amount ?? 0),
          material_cost: 0,
          vat_rate: 0,
          occurred_on: due,
          description,
          method: "Nakit",
        });
    }
    const nextDue = nextRecurringDate(
      due,
      row.payload.frequency ?? "monthly",
      Number(row.payload.interval ?? 1),
    );
    await saveTemplate.mutateAsync({
      id: row.id,
      payload: { ...row.payload, next_due: nextDue, last_confirmed_due: due },
    });
    toast.success(t("Kayıt onaylandı ve sonraki vade güncellendi."));
  };

  const toggleActive = (row: RepeatRow) =>
    saveTemplate.mutate({
      id: row.id,
      payload: { ...row.payload, active: row.payload.active === false },
    });

  return (
    <main className="mx-auto max-w-5xl space-y-6 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">
            {t("Planlı finans")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("Tekrarlayan İşlemler")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Vadesi gelen hareketler onayınızı bekler; hiçbir kayıt kendiliğinden eklenmez.")}
          </p>
        </div>
        <div className="rounded-2xl border bg-card px-4 py-3">
          <span className="text-xs text-muted-foreground">{t("Aylık sabit gider tahmini")}</span>
          <p className="text-xl font-bold tabular-nums">{formatTL(fixedLoad)}</p>
        </div>
      </header>
      <form
        onSubmit={(event) => void createTemplate(event)}
        onChangeCapture={draft.touch}
        className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {draft.available && <button type="button" className="text-primary" onClick={draft.restore}>Taslağı aç</button>}
        <div className="space-y-1 lg:col-span-2">
          <Label htmlFor="repeat-title">{t("Kayıt adı")}</Label>
          <Input
            id="repeat-title"
            required
            maxLength={120}
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="repeat-kind">{t("İşlem türü")}</Label>
          <select
            id="repeat-kind"
            value={form.kind}
            onChange={(event) => setForm({ ...form, kind: event.target.value as RepeatKind })}
            className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
          >
            <option value="expense">{t("Gider")}</option>
            <option value="income">{t("Tahsilat")}</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="repeat-amount">{t("Tutar (TL)")}</Label>
          <Input
            id="repeat-amount"
            required
            min="0.01"
            type="number"
            step="0.01"
            value={form.amount}
            onChange={(event) => setForm({ ...form, amount: event.target.value })}
          />
        </div>
        {form.kind === "expense" ? (
          <div className="space-y-1">
            <Label htmlFor="repeat-category">{t("Kategori")}</Label>
            <select
              id="repeat-category"
              value={form.category}
              onChange={(event) =>
                setForm({ ...form, category: event.target.value as ExpenseCategory })
              }
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {t(
                    (
                      {
                        yakit: "Yakıt",
                        yemek: "Yemek",
                        hirdavat: "Hırdavat",
                        vergi: "Vergi",
                        diger: "Diğer",
                      } as const
                    )[category],
                  )}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="space-y-1">
            <Label htmlFor="repeat-customer">{t("Müşteri")}</Label>
            <select
              id="repeat-customer"
              required
              value={form.customerId}
              onChange={(event) => setForm({ ...form, customerId: event.target.value })}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
            >
              <option value="">{t("Müşteri seçin")}</option>
              {customerRows.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="space-y-1">
          <Label htmlFor="repeat-frequency">{t("Tekrar sıklığı")}</Label>
          <select
            id="repeat-frequency"
            value={form.frequency}
            onChange={(event) =>
              setForm({ ...form, frequency: event.target.value as RecurringFrequency })
            }
            className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
          >
            <option value="weekly">{t("Haftalık")}</option>
            <option value="monthly">{t("Aylık")}</option>
            <option value="yearly">{t("Yıllık")}</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="repeat-interval">{t("Her kaç dönemde")}</Label>
          <Input
            id="repeat-interval"
            type="number"
            min="1"
            max="24"
            value={form.interval}
            onChange={(event) => setForm({ ...form, interval: event.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="repeat-next">{t("İlk vade")}</Label>
          <Input
            id="repeat-next"
            type="date"
            value={form.nextDue}
            onChange={(event) => setForm({ ...form, nextDue: event.target.value })}
          />
        </div>
        <Button type="submit" className="min-h-11 lg:col-span-4" disabled={saveTemplate.isPending}>
          <Plus className="size-4" />
          {t("Düzenli kayıt ekle")}
        </Button>
      </form>
      {!ready ? (
        <div
          className="h-28 animate-pulse rounded-2xl bg-muted"
          aria-label={t("Tekrarlayan kayıtlar yükleniyor")}
        />
      ) : templateQuery.isError || transactions.isError || expenses.isError || customers.isError ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive"
        >
          {t("Bazı tekrar kayıtları doğrulanamadı.")}
        </p>
      ) : templates.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t("Henüz düzenli kayıt eklenmedi.")}
        </div>
      ) : (
        <section className="grid gap-3 md:grid-cols-2">
          {templates.map((row) => {
            const active = row.payload.active !== false;
            const next = String(row.payload.next_due ?? "");
            const due = dueOccurrences(
              next,
              row.payload.frequency ?? "monthly",
              Number(row.payload.interval ?? 1),
              today,
            );
            return (
              <article
                key={row.id}
                className={`space-y-3 rounded-2xl border bg-card p-4 ${due.count > 0 && active ? "border-warning/50" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{String(row.payload.title ?? "")}</h2>
                    <p className="text-sm text-muted-foreground">
                      {row.payload.kind === "income" ? t("Tahsilat") : t("Gider")} ·{" "}
                      {t(row.payload.frequency ?? "monthly")} · {t("Sonraki vade")}: {next}
                    </p>
                  </div>
                  <strong className="tabular-nums">
                    {formatTL(Number(row.payload.amount ?? 0))}
                  </strong>
                </div>
                {due.count > 0 && active && (
                  <div className="rounded-xl bg-warning/10 p-3 text-sm">
                    <CalendarClock className="mr-1 inline size-4" />
                    {due.count > 1
                      ? `${due.count} ${t("dönem gecikti")}`
                      : t("Vadesi geldi; onayınız bekleniyor.")}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {due.count > 0 && active && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void confirmDue(row)}
                      disabled={
                        saveTemplate.isPending || saveFinance.isPending || saveIncome.isPending
                      }
                    >
                      <Check className="size-4" />
                      {t("Onayla ve kaydet")}
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => toggleActive(row)}
                    disabled={saveTemplate.isPending}
                  >
                    {active ? <Pause className="size-4" /> : <Play className="size-4" />}
                    {active ? t("Duraklat") : t("Etkinleştir")}
                  </Button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
