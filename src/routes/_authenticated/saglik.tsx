import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { FinancialTools } from "@/components/app/FinancialTools";
import { OperationsToolkit } from "@/components/app/OperationsToolkit";
import { Activity, ArrowUpRight, HeartPulse, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  customerBalance,
  formatTL,
  overdueAmount,
  todayISO,
  type Expense,
  type Tx,
} from "@/lib/finance";
import { financialHealthScore } from "@/lib/financial-health";
import { useExpenses, useTransactions } from "@/lib/data";
import { pageHead, useRecords, useSaveRecord } from "@/lib/work";
import { useLanguage } from "@/lib/language";
import { toast } from "sonner";
import { SavingsGoals } from "@/components/app/SavingsGoals";
import { SharedSavingsGoals } from "@/components/app/SharedSavingsGoals";
import { EmergencyFundCalculator } from "@/components/app/EmergencyFundCalculator";

export const Route = createFileRoute("/_authenticated/saglik")({
  head: () =>
    pageHead("Finansal Sağlık", "Kayıtlı finans hareketlerinden anlaşılır bir haftalık özet alın."),
  component: FinancialHealthPage,
});
type ScoreHistory = { date: string; score: number };

function FinancialHealthPage() {
  const { t } = useLanguage();
  const transactions = useTransactions();
  const expenses = useExpenses();
  const settings = useRecords("settings");
  const save = useSaveRecord("settings");
  const historyRecord = settings.data?.find(
    (row) => row.payload.key === "financial-health-history",
  );
  const history: ScoreHistory[] = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(String(historyRecord?.payload.history_json ?? "[]"));
      return Array.isArray(parsed)
        ? parsed.filter(
            (row): row is ScoreHistory =>
              !!row &&
              typeof row === "object" &&
              typeof row.date === "string" &&
              Number.isFinite(row.score),
          )
        : [];
    } catch {
      return [];
    }
  }, [historyRecord]);
  const summary = useMemo(() => {
    const txs = (transactions.data ?? []) as Tx[];
    const exps = (expenses.data ?? []) as Expense[];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 90);
    const within90 = (value: string) => value >= cutoff.toISOString().slice(0, 10);
    const income = txs
      .filter((row) => row.kind === "payment" && within90(row.occurred_on))
      .reduce((sum, row) => sum + Number(row.amount), 0);
    const outflow = exps
      .filter((row) => within90(row.occurred_on))
      .reduce((sum, row) => sum + Number(row.amount), 0);
    const weekly = Array.from({ length: 13 }, (_, index) => {
      const from = new Date(cutoff);
      from.setDate(from.getDate() + index * 7);
      const to = new Date(from);
      to.setDate(to.getDate() + 7);
      return exps
        .filter(
          (row) =>
            row.occurred_on >= from.toISOString().slice(0, 10) &&
            row.occurred_on < to.toISOString().slice(0, 10),
        )
        .reduce((sum, row) => sum + Number(row.amount), 0);
    });
    const averageWeekly = weekly.reduce((sum, value) => sum + value, 0) / weekly.length;
    const variance =
      weekly.reduce((sum, value) => sum + (value - averageWeekly) ** 2, 0) / weekly.length;
    const stability =
      averageWeekly > 0 ? Math.max(0, 100 - (Math.sqrt(variance) / averageWeekly) * 50) : 100;
    const receivable = Math.max(0, customerBalance(txs));
    const overdue = overdueAmount(txs);
    const net = income - outflow;
    const result = financialHealthScore({
      reserveDays: outflow > 0 ? Math.max(0, net) / (outflow / 90) : 30,
      debtToIncomePercent: income > 0 ? (receivable / income) * 100 : receivable > 0 ? 100 : 0,
      overduePercent: receivable > 0 ? Math.min(100, (overdue / receivable) * 100) : 0,
      expenseStabilityPercent: stability,
      savingsPercent: income > 0 ? (net / income) * 100 : 0,
    });
    return { ...result, income, outflow, net, receivable };
  }, [transactions.data, expenses.data]);

  const saveScore = async () => {
    const today = todayISO();
    if (history.some((entry) => entry.date === today)) {
      toast.message(t("Bugünün puanı zaten kaydedilmiş."));
      return;
    }
    await save.mutateAsync({
      id: historyRecord?.id,
      payload: {
        ...(historyRecord?.payload ?? {}),
        key: "financial-health-history",
        history_json: JSON.stringify(
          [...history, { date: today, score: summary.score }].slice(-52),
        ),
      },
    });
  };

  const metrics = [
    [
      t("Kayıtlı nakit tahmini"),
      `${Math.max(0, Math.floor(summary.net / Math.max(summary.outflow / 90, 1)))} ${t("gün")}`,
    ],
    [t("Alacak bakiyesi"), formatTL(summary.receivable)],
    [t("Son 90 gün gelir"), formatTL(summary.income)],
    [t("Son 90 gün gider"), formatTL(summary.outflow)],
  ];
  const labels = [
    [t("Nakit rezervi"), summary.components.reserve],
    [t("Borç/gelir dengesi"), summary.components.debt],
    [t("Tahsilat"), summary.components.collection],
    [t("Gider istikrarı"), summary.components.stability],
    [t("Tasarruf"), summary.components.savings],
  ] as const;

  return (
    <main className="mx-auto max-w-5xl space-y-6 pb-24">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">
          {t("Haftalık finans koçu")}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("Finansal Sağlık")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("90 günlük kayıtlarından hesaplanan, açıklanabilir bir özet.")}
        </p>
      </header>
      <OperationsToolkit group="finance" />
      <FinancialTools />
      <SavingsGoals />
      <SharedSavingsGoals />
      <EmergencyFundCalculator />
      {transactions.isLoading || expenses.isLoading || settings.isLoading ? (
        <div
          className="h-48 animate-pulse rounded-3xl bg-muted"
          aria-label={t("Finansal durum yükleniyor")}
        />
      ) : transactions.isError || expenses.isError || settings.isError ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive"
        >
          {t("Finans verileri yüklenemedi. Skor oluşturulmadı.")}
        </p>
      ) : (
        <>
          <section className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
            <div className="rounded-3xl border bg-card p-6">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <HeartPulse className="size-5 text-primary" />
                {t("Finansal sağlık skoru")}
              </div>
              <div className="mt-5 flex items-end gap-2">
                <span className="text-6xl font-bold tabular-nums tracking-tight">
                  {summary.score}
                </span>
                {Boolean(transactions.data?.length || expenses.data?.length) && <span className="pb-2 text-sm text-muted-foreground">/100</span>}
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${summary.score}%` }}
                />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {t(
                  "Yalnızca uygulamaya kaydedilen hareketleri kapsar; resmî mali değerlendirme değildir.",
                )}
              </p>
              <Button
                type="button"
                className="mt-4 min-h-11"
                variant="outline"
                disabled={save.isPending}
                onClick={() => void saveScore()}
              >
                <Save className="size-4" />
                {t("Bugünkü skoru kaydet")}
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {labels.map(([label, value]) => (
                <article key={label} className="rounded-2xl border bg-card p-4">
                  <div className="flex justify-between gap-3 text-sm">
                    <span>{label}</span>
                    <strong className="tabular-nums">{Math.round(value)}</strong>
                  </div>
                  <div className="mt-3 h-1.5 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary/70"
                      style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
                    />
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {metrics.map(([label, value]) => (
              <article key={label} className="rounded-2xl border bg-card p-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
              </article>
            ))}
          </section>
          <section className="grid gap-4 lg:grid-cols-2">
            <article className="rounded-2xl border bg-card p-4">
              <h2 className="flex items-center gap-2 font-semibold">
                <Activity className="size-4 text-primary" />
                {t("Haftalık öneriler")}
              </h2>
              {summary.advice.length ? (
                <ul className="mt-3 space-y-2">
                  {summary.advice.map((advice) => (
                    <li key={advice} className="flex gap-2 text-sm">
                      <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-primary" />
                      {t(advice)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  {t("Kayıtlı verilerde öncelikli bir uyarı yok.")}
                </p>
              )}
            </article>
            <article className="rounded-2xl border bg-card p-4">
              <h2 className="font-semibold">{t("Skor geçmişi")}</h2>
              {history.length ? (
                <div
                  role="img"
                  aria-label={t("Kaydedilen skor geçmişi")}
                  className="mt-4 flex h-20 items-end gap-1"
                >
                  {history.slice(-20).map((row) => (
                    <span
                      key={row.date}
                      title={`${row.date}: ${row.score}`}
                      className="min-w-2 flex-1 rounded-t bg-primary/70"
                      style={{ height: `${Math.max(4, row.score)}%` }}
                    />
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  {t("Puan geçmişi için bugünkü skoru kaydedin.")}
                </p>
              )}
            </article>
          </section>
        </>
      )}
    </main>
  );
}
