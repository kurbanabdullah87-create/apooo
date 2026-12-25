import { drawDocumentHeading, drawSummaryCards } from "@/lib/pdf-layout";
import { downloadReportWorkbook } from "@/lib/report-export";
import { preparePdfText } from "@/lib/pdf-font";
import { drawPdfTable, finishPdfTables, formatPdfMoney, setPdfFont } from "@/lib/pdf-table";
import { getAppLocale } from "@/lib/locale";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { saveFile } from "@/lib/file-transfer";
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/config/app";
import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { canUseExpenseCategory, EXPENSE_LABELS, formatTL, monthKey, monthSummary, receivableAging, todayISO, type ExpenseCategory } from "@/lib/finance";
import { pageHead, useRecords, elapsedSeconds, payrollEntryAmount } from "@/lib/work";
import { useMembers } from "@/lib/job-fields";
import { Link } from "@tanstack/react-router";
import { useBankAccounts, useBankMovements, useBankOwnerId, useBankVault } from "@/lib/bank";
import { Input } from "@/components/ui/input";
import { calculatePeriodFinance } from "@/lib/finance-period";
import { buildSafeCsv } from "@/lib/csv";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { useMe } from "@/hooks/use-me";
import { Disclaimer } from "@/components/app/Disclaimer";

const ReportTrendChart = lazy(() => import("@/components/app/ReportCharts").then((m) => ({ default: m.ReportTrendChart })));
const ReportSeasonChart = lazy(() => import("@/components/app/ReportCharts").then((m) => ({ default: m.ReportSeasonChart })));
const ReportCustomerChart = lazy(() => import("@/components/app/ReportCharts").then((m) => ({ default: m.ReportCustomerChart })));

export const Route = createFileRoute("/_authenticated/rapor")({ head: () => pageHead("Aylık Rapor", "Finans, işler, ekip ve ekipman özeti."), component: MonthlyReport });

function MonthlyReport() {
  const me = useMe();
  const businessProfile = useBusinessProfile();
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [bankPassphrase, setBankPassphrase] = useState("");
  const transactions = useTransactions(); const expenses = useExpenses(); const customers = useCustomers();
  const jobs = useRecords("job"); const payroll = useRecords("payroll"); const payrollPayments = useRecords("payment"); const payrollAdvances = useRecords("advance"); const attendance = useRecords("attendance"); const equipment = useRecords("equipment"); const members = useMembers();
  const bankOwner = useBankOwnerId(); const bankVault = useBankVault(bankOwner);
  useEffect(() => {
    if (!bankOwner) return;
    if (bankVault.exists === false) void bankVault.create("").catch(() => undefined);
    else if (bankVault.exists && !bankVault.passwordProtected && !bankVault.unlocked) void bankVault.unlock("").catch(() => undefined);
  }, [bankOwner, bankVault.exists, bankVault.passwordProtected, bankVault.unlocked]);
  useEffect(() => () => { if (bankVault.passwordProtected) bankVault.lock(); }, [bankOwner, bankVault.passwordProtected]);
  const bankAccounts = useBankAccounts(bankOwner, bankVault.unlocked);
  const bankMovements = useBankMovements(bankOwner, bankVault.unlocked ? "all" : null, bankVault.unlocked);
  const data = useMemo(() => {
    const canUseCategory = (category: ExpenseCategory) => canUseExpenseCategory(category, () => true);
    const canUseJobLinks = Boolean(true);
    const txs = (transactions.data ?? []).filter((row) => monthKey(row.occurred_on) === month);
    const exps = (expenses.data ?? []).filter((row) => monthKey(row.occurred_on) === month);
    const jobRows = (jobs.data ?? []).filter((row) => String(row.payload.date ?? "").startsWith(month));
    const finished = jobRows.filter((row) => row.payload.status === "Tamamlandı");
    // Job contribution uses only explicitly recorded job price, material cost and
    // expenses linked to that job. It is not an accounting profit figure.
    const jobContribution = finished.map((job) => {
      const revenue = Number(job.payload.price ?? 0) || Number(job.payload.hourly_rate ?? 0) * Number(job.payload.planned_hours ?? 0);
      const material = Number(job.payload.material_cost ?? 0);
      const linkedExpenses = canUseJobLinks ? exps.filter((expense) => expense.job_record_id === job.id).reduce((sum, expense) => sum + Number(expense.amount || 0), 0) : 0;
      const vatRate = Number(job.payload.vat_rate ?? 0);
      const netRevenue = vatRate > 0 ? revenue / (1 + vatRate / 100) : revenue;
      return { id: job.id, title: String(job.payload.title ?? "İş"), revenue, material, linkedExpenses, recordedContribution: netRevenue - material - linkedExpenses };
    }).filter((row) => row.revenue > 0 || row.material > 0 || row.linkedExpenses > 0).sort((a, b) => a.recordedContribution - b.recordedContribution);
    const expenseCategoryKeys = Object.keys(EXPENSE_LABELS) as ExpenseCategory[];
    const expenseCategories = [
      ...expenseCategoryKeys.filter(canUseCategory).map((key) => ({ name: EXPENSE_LABELS[key], value: exps.filter((row) => row.category === key).reduce((sum, row) => sum + row.amount, 0) })),
      { name: "Diğer giderler", value: exps.filter((row) => !canUseCategory(row.category)).reduce((sum, row) => sum + Number(row.amount), 0) },
    ].filter((row) => row.value > 0);
    const topCustomers = (customers.data ?? []).map((customer) => ({ customer, income: txs.filter((row) => row.customer_id === customer.id && row.kind === "payment").reduce((sum, row) => sum + row.amount, 0) })).filter((row) => row.income > 0).sort((a, b) => b.income - a.income).slice(0, 5);
    const repeatWork = (customers.data ?? []).map((customer) => {
      const dates = (jobs.data ?? []).filter((row) => row.payload.status === "Tamamlandı" && row.payload.customer_id === customer.id).map((row) => Date.parse(`${String(row.payload.date ?? "").slice(0, 10)}T12:00:00`)).filter(Number.isFinite).sort((a, b) => a - b);
      const intervals = dates.slice(1).map((date, index) => (date - (dates[index] ?? date)) / 86_400_000);
      return { id: customer.id, name: customer.name, completedJobs: dates.length, averageGapDays: intervals.length ? intervals.reduce((sum, days) => sum + days, 0) / intervals.length : null, lastWorkDays: dates.length ? Math.max(0, Math.floor((Date.now() - (dates[dates.length - 1] ?? Date.now())) / 86_400_000)) : null };
    }).filter((row) => row.completedJobs > 1).sort((a, b) => b.completedJobs - a.completedJobs).slice(0, 8);
    const staff = members.map((member) => {
      const worked = (payroll.data ?? []).filter((row) => row.owner_id === member.id && String(row.payload.date ?? "").startsWith(month));
      const paid = (payrollPayments.data ?? []).filter((row) => row.owner_id === member.id && String(row.payload.date ?? "").startsWith(month)).reduce((sum, row) => sum + Number(row.payload.amount ?? 0), 0);
      const advances = (payrollAdvances.data ?? []).filter((row) => row.owner_id === member.id && String(row.payload.date ?? "").startsWith(month)).reduce((sum, row) => sum + Number(row.payload.amount ?? 0), 0);
      return { name: member.username, hours: worked.reduce((sum, row) => sum + Number(row.payload.overtime_hours ?? 0) + Number(row.payload.days ?? 0) * Number(row.payload.standard_hours ?? 8), 0), earned: worked.reduce((sum, row) => sum + payrollEntryAmount(row.payload), 0), paid: paid + advances };
    }).filter((row) => row.hours > 0 || row.paid > 0);
    const attendanceStats = members.map((member) => {
      const shifts = (attendance.data ?? []).filter((row) => row.owner_id === member.id && String(row.payload.date ?? "").startsWith(month));
      const hours = shifts.reduce((sum, row) => {
        const start = Date.parse(String(row.payload.clock_in_at ?? ""));
        const end = row.payload.clock_out_at ? Date.parse(String(row.payload.clock_out_at)) : Date.now();
        return Number.isFinite(start) && Number.isFinite(end) ? sum + Math.max(0, end - start) / 3_600_000 : sum;
      }, 0);
      return { name: member.username, shifts: shifts.length, hours, averageDailyHours: shifts.length ? hours / new Set(shifts.map((row) => String(row.payload.date ?? ""))).size : 0 };
    }).filter((row) => row.shifts > 0);
    const equipmentUse = (equipment.data ?? []).map((item) => ({ name: String(item.payload.name ?? "Ekipman"), uses: jobRows.filter((job) => job.payload.equipment_id === item.id).length })).filter((row) => row.uses > 0).sort((a, b) => b.uses - a.uses).slice(0, 5);
    const summary = monthSummary(txs, exps, month);
    const vatSummary = [...new Set(txs.filter((row) => row.kind === "debt").map((row) => Number(row.vat_rate ?? 0)))].sort((a, b) => a - b).map((rate) => {
      const rows = txs.filter((row) => row.kind === "debt" && Number(row.vat_rate ?? 0) === rate);
      const gross = rows.reduce((sum, row) => sum + Number(row.amount), 0);
      const base = rate > 0 ? gross / (1 + rate / 100) : gross;
      return { rate, gross, base, vat: gross - base, count: rows.length };
    });
    const aging = receivableAging(transactions.data ?? []);
    const trendMonths = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(); date.setDate(1); date.setMonth(date.getMonth() - (11 - index));
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const previousKey = `${date.getFullYear() - 1}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      return { key, name: `${date.toLocaleDateString(getAppLocale(), { month: "short" })} '${String(date.getFullYear()).slice(-2)}`, income: (transactions.data ?? []).filter((row) => row.kind === "payment" && monthKey(row.occurred_on) === key).reduce((sum, row) => sum + Number(row.amount), 0), previousIncome: (transactions.data ?? []).filter((row) => row.kind === "payment" && monthKey(row.occurred_on) === previousKey).reduce((sum, row) => sum + Number(row.amount), 0), expense: (expenses.data ?? []).filter((row) => monthKey(row.occurred_on) === key).reduce((sum, row) => sum + Number(row.amount), 0), jobs: (jobs.data ?? []).filter((row) => String(row.payload.date ?? "").startsWith(key)).length };
    });
    const currentDate = new Date();
    const seasonalTrend = Array.from({ length: currentDate.getMonth() + 1 }, (_, monthIndex) => {
      const key = `${currentDate.getFullYear()}-${String(monthIndex + 1).padStart(2, "0")}`;
      const previousKey = `${currentDate.getFullYear() - 1}-${String(monthIndex + 1).padStart(2, "0")}`;
      return { name: new Date(2024, monthIndex, 1).toLocaleDateString(getAppLocale(), { month: "short" }), currentRevenue: (transactions.data ?? []).filter((row) => row.kind === "payment" && monthKey(row.occurred_on) === key).reduce((sum, row) => sum + Number(row.amount), 0), previousRevenue: (transactions.data ?? []).filter((row) => row.kind === "payment" && monthKey(row.occurred_on) === previousKey).reduce((sum, row) => sum + Number(row.amount), 0), currentJobs: (jobs.data ?? []).filter((row) => String(row.payload.date ?? "").startsWith(key)).length, previousJobs: (jobs.data ?? []).filter((row) => String(row.payload.date ?? "").startsWith(previousKey)).length };
    });
    const seasonalityByMonth = Array.from({ length: 12 }, (_, monthIndex) => {
      const matchingMonths = new Map<string, number>();
      for (const row of transactions.data ?? []) if (row.kind === "payment" && Number(row.occurred_on.slice(5, 7)) === monthIndex + 1) matchingMonths.set(monthKey(row.occurred_on), (matchingMonths.get(monthKey(row.occurred_on)) ?? 0) + Number(row.amount));
      return { monthIndex, yearsObserved: matchingMonths.size, averageRevenue: matchingMonths.size ? [...matchingMonths.values()].reduce((sum, value) => sum + value, 0) / matchingMonths.size : 0 };
    });
    const peakSeason = seasonalityByMonth.filter((row) => row.yearsObserved >= 2).sort((a, b) => b.averageRevenue - a.averageRevenue)[0];
    const expenseTrend = expenseCategoryKeys.filter(canUseCategory).map((category) => {
      const mean = (keys: string[]) => keys.reduce((total, key) => total + (expenses.data ?? []).filter((row) => row.category === category && monthKey(row.occurred_on) === key).reduce((sum, row) => sum + Number(row.amount), 0), 0) / Math.max(1, keys.length);
      const old = mean(trendMonths.slice(-6, -3).map((row) => row.key));
      const recent = mean(trendMonths.slice(-3).map((row) => row.key));
      return { name: EXPENSE_LABELS[category], change: old > 0 ? (recent - old) / old * 100 : 0, recent };
    }).filter((row) => row.recent > 0);
    const premiumExpenseTrend = (() => {
      const mean = (keys: string[]) => keys.reduce((total, key) => total + (expenses.data ?? []).filter((row) => !canUseCategory(row.category) && monthKey(row.occurred_on) === key).reduce((sum, row) => sum + Number(row.amount), 0), 0) / Math.max(1, keys.length);
      const old = mean(trendMonths.slice(-6, -3).map((row) => row.key));
      const recent = mean(trendMonths.slice(-3).map((row) => row.key));
      return recent > 0 ? [{ name: "Diğer giderler", change: old > 0 ? (recent - old) / old * 100 : 0, recent }] : [];
    })();
    expenseTrend.push(...premiumExpenseTrend);
    expenseTrend.sort((a, b) => b.change - a.change);
    const bankRows = (bankMovements.data ?? []).filter((row) => monthKey(row.date) === month);
    const cashTotalsRows = bankRows.filter((row) => row.source !== "transfer");
    const bankByCurrency = [...new Set(cashTotalsRows.map((row) => bankAccounts.data?.find((account) => account.id === row.account_id)?.currency || "TRY"))].map((currency) => ({ currency, incoming: cashTotalsRows.filter((row) => (bankAccounts.data?.find((account) => account.id === row.account_id)?.currency || "TRY") === currency && row.direction === "incoming").reduce((sum, row) => sum + Number(row.amount), 0), outgoing: cashTotalsRows.filter((row) => (bankAccounts.data?.find((account) => account.id === row.account_id)?.currency || "TRY") === currency && row.direction === "outgoing").reduce((sum, row) => sum + Number(row.amount), 0) }));
    const periodFrom = `${month}-01`;
    const monthDate = new Date(`${periodFrom}T12:00:00`);
    const periodTo = `${month}-${String(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate()).padStart(2, "0")}`;
    const sharedFinance = calculatePeriodFinance({ transactions: transactions.data ?? [], expenses: expenses.data ?? [], payroll: payroll.data ?? [], advances: payrollAdvances.data ?? [], payrollPayments: payrollPayments.data ?? [], from: periodFrom, to: periodTo });
    const payrollOutflow = sharedFinance.advancesPaid + sharedFinance.payrollPaid;
    const totalSeconds = finished.reduce((sum, row) => sum + elapsedSeconds(row.payload), 0);
    const durationVariance = finished.map((job) => {
      const plannedHours = Number(job.payload.planned_hours ?? 0);
      const actualHours = elapsedSeconds(job.payload) / 3600;
      return { id: job.id, title: String(job.payload.title ?? "İş"), plannedHours, actualHours, varianceHours: actualHours - plannedHours, variancePercent: plannedHours > 0 ? (actualHours - plannedHours) / plannedHours * 100 : 0 };
    }).filter((job) => job.plannedHours > 0).sort((a, b) => b.variancePercent - a.variancePercent);
    const hourHeatmap = Array.from({ length: 7 }, (_, weekday) => ({ weekday, hours: Array.from({ length: 15 }, (_, index) => ({ hour: index + 7, count: 0 })) }));
    for (const job of jobs.data ?? []) {
      if (job.payload.status !== "Tamamlandı" || !job.payload.completed_at) continue;
      const completedAt = new Date(String(job.payload.completed_at));
      if (!Number.isFinite(completedAt.getTime()) || monthKey(completedAt.toLocaleDateString("sv-SE")) !== month) continue;
      const weekday = completedAt.getDay(); const hour = completedAt.getHours();
      if (hour >= 7 && hour <= 21) hourHeatmap[weekday]!.hours[hour - 7]!.count += 1;
    }
    const maxHourlyCompletions = Math.max(0, ...hourHeatmap.flatMap((row) => row.hours.map((slot) => slot.count)));
    const bestHour = hourHeatmap.flatMap((row) => row.hours.map((slot) => ({ ...slot, weekday: row.weekday }))).filter((slot) => slot.count > 0).sort((a, b) => b.count - a.count)[0];
    const contributionTotals = jobContribution.reduce((totals, row) => ({ revenue: totals.revenue + row.revenue, material: totals.material + row.material, linkedExpenses: totals.linkedExpenses + row.linkedExpenses, recordedContribution: totals.recordedContribution + row.recordedContribution }), { revenue: 0, material: 0, linkedExpenses: 0, recordedContribution: 0 });
    // A transparent run-rate estimate based on the three most recently completed
    // calendar months; it is descriptive analytics, not an ML/accounting forecast.
    const now = new Date();
    const completedMonths = Array.from({ length: 3 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - index - 1, 1);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    });
    const monthlyIncome = completedMonths.map((key) => (transactions.data ?? []).filter((row) => row.kind === "payment" && monthKey(row.occurred_on) === key).reduce((sum, row) => sum + Number(row.amount), 0));
    const monthlyExpense = completedMonths.map((key) => (expenses.data ?? []).filter((row) => monthKey(row.occurred_on) === key).reduce((sum, row) => sum + Number(row.amount), 0));
    const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);
    const customerActivity = (customers.data ?? []).map((customer) => {
      const customerTxs = (transactions.data ?? []).filter((row) => row.customer_id === customer.id);
      const lastDate = customerTxs.map((row) => row.occurred_on).sort().at(-1) ?? customer.created_at.slice(0, 10);
      const daysSince = Math.max(0, Math.floor((now.getTime() - new Date(`${lastDate}T12:00:00`).getTime()) / 86_400_000));
      const collected = customerTxs.filter((row) => row.kind === "payment").reduce((sum, row) => sum + Number(row.amount), 0);
      return { id: customer.id, name: customer.name, daysSince, visits: customerTxs.filter((row) => row.kind === "debt").length, collected };
    });
    const allJobs = jobs.data ?? [];
    const openJobs = allJobs.filter((row) => !["Tamamlandı", "İptal"].includes(String(row.payload.status ?? "")));
    const pipelineValue = openJobs.reduce((sum, row) => sum + (Number(row.payload.price ?? 0) || Number(row.payload.hourly_rate ?? 0) * Number(row.payload.planned_hours ?? 0)), 0);
    const funnelStatuses = ["Teklif", "Bekliyor", "Devam Ediyor", "Tamamlandı"].map((status) => ({ status, count: allJobs.filter((row) => row.payload.status === status).length }));
    const churnRiskCustomers = customerActivity.filter((row) => row.visits > 0 && row.daysSince >= 60).sort((a, b) => b.daysSince - a.daysSince).slice(0, 5);
    return { summary: { ...summary, income: sharedFinance.collected, expense: sharedFinance.expenses, net: sharedFinance.netCashFlow }, grossAccrued: sharedFinance.grossAccrued, payrollEarned: sharedFinance.payrollEarned, payrollOutflow, bankRows, bankByCurrency, jobs: jobRows.length, completed: finished.length, cancelled: jobRows.filter((row) => row.payload.status === "İptal").length, averageHours: finished.length ? totalSeconds / finished.length / 3600 : 0, durationVariance, expenseCategories, vatSummary, topCustomers, repeatWork, staff, attendanceStats, equipmentUse, totalSeconds, jobContribution, contributionTotals, aging, trendMonths, seasonalTrend, peakSeason, expenseTrend, hourHeatmap, maxHourlyCompletions, bestHour, analytics: { revenueRunRate: average(monthlyIncome), expenseRunRate: average(monthlyExpense), revenueRange: [Math.min(...monthlyIncome), Math.max(...monthlyIncome)] as [number, number], expenseRange: [Math.min(...monthlyExpense), Math.max(...monthlyExpense)] as [number, number], historyMonths: completedMonths, churnRiskCustomers, openJobs: openJobs.length, pipelineValue, funnelStatuses, activeCustomers: customerActivity.filter((row) => row.daysSince < 60 && row.visits > 0).length, customerCount: customerActivity.length } };
  }, [transactions.data, expenses.data, customers.data, jobs.data, payroll.data, payrollPayments.data, payrollAdvances.data, attendance.data, equipment.data, members, bankMovements.data, bankAccounts.data, month, me.data]);
  const title = new Date(`${month}-01T12:00:00`).toLocaleDateString(getAppLocale(), { month: "long", year: "numeric" });
  const shift = (amount: number) => { const date = new Date(`${month}-01T12:00:00`); date.setMonth(date.getMonth() + amount); setMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`); };
  const loading = transactions.isLoading || expenses.isLoading || customers.isLoading || jobs.isLoading || payroll.isLoading || attendance.isLoading || equipment.isLoading;

  async function exportPdf(share = false) {
    try {
      const { jsPDF } = await import("jspdf"); const doc = new jsPDF({ unit: "mm", format: "a4" }); let y = 20;
      const pdfText = await preparePdfText(doc);
      doc.setProperties({ title: APP_NAME + " aylık raporu · " + title, subject: "Aylık finans ve operasyon özeti", author: APP_NAME, creator: APP_NAME });
      y=drawDocumentHeading(doc,{business:{name:businessProfile.activeProfile?.name || APP_NAME},
        title:"Aylık finans raporu",number:"AY-" + month,date:new Date().toLocaleDateString(getAppLocale()),period:title},pdfText);
      y=drawSummaryCards(doc,y,[{label:"Tahsilat",value:formatPdfMoney(data.summary.income)},
        {label:"Gider",value:formatPdfMoney(data.summary.expense)},{label:"Net",value:formatPdfMoney(data.summary.net)}],pdfText);
      let heading = "";
      let sectionRows: [string, string][] = [];
      const flushSection = () => {
        if (sectionRows.length === 0) return;
        y = drawPdfTable(doc, {
          x: 18, y, title: heading, text: pdfText, rows: sectionRows,
          columns: [{ header: "Kalem", width: 104 }, { header: "Değer", width: 70, align: "right" }],
        }) + 5;
        sectionRows = [];
      };
      const section = (label: string) => { flushSection(); heading = label; };
      const line = (label: string, value: string) => { sectionRows.push([label, value]); };
      section("Finansal özet"); line("Brüt iş / alacak (KDV dâhil, tahakkuk)", formatPdfMoney(data.grossAccrued)); line("Tahsilat", formatPdfMoney(data.summary.income)); line("Gider", formatPdfMoney(data.summary.expense)); line("Hak edilen yevmiye", formatPdfMoney(data.payrollEarned)); line("Yevmiye ödeme ve avansları", formatPdfMoney(data.payrollOutflow)); line("Net nakit akışı", formatPdfMoney(data.summary.net));
      section("KDV matrah özeti · kayıtlı cari borçlar"); if (!data.vatSummary.length) line("KDV satırı", "Bu ay KDV oranı kayıtlı borç yok"); else data.vatSummary.forEach((row) => { line(`%${row.rate} · ${row.count} kayıt`, `Matrah ${formatPdfMoney(row.base)} · KDV ${formatPdfMoney(row.vat)} · toplam ${formatPdfMoney(row.gross)}`); });
      section("Kasa hareket özeti"); if (!bankVault.unlocked) line("Kişisel kasa", "Kilitli · ayrıntılar eklenmedi"); else if (!data.bankRows.length) line("Hareket", "Bu ay kayıt yok"); else { data.bankByCurrency.forEach((row) => { line(`Gelen · ${row.currency}`, new Intl.NumberFormat(getAppLocale(), { style: "currency", currency: row.currency }).format(row.incoming)); line(`Giden · ${row.currency}`, new Intl.NumberFormat(getAppLocale(), { style: "currency", currency: row.currency }).format(row.outgoing)); }); section("Kasa hareket ayrıntıları"); data.bankRows.forEach((row) => { const account = bankAccounts.data?.find((item) => item.id === row.account_id); const currency = account?.currency || "TRY"; line(`${row.date} · ${row.counterparty || "Taraf belirtilmemiş"}`, new Intl.NumberFormat(getAppLocale(), { style: "currency", currency }).format(row.amount * (row.direction === "outgoing" ? -1 : 1))); line(row.description || "Açıklama yok", ""); }); }
      section("Analitik ve operasyon öngörüleri"); line("Son 3 tamamlanmış ay ortalama tahsilat çalışma hızı", formatPdfMoney(data.analytics.revenueRunRate)); line("Geçmiş tahsilat aralığı", `${formatPdfMoney(data.analytics.revenueRange[0])} – ${formatPdfMoney(data.analytics.revenueRange[1])}`); line("Son 3 tamamlanmış ay ortalama gider", formatPdfMoney(data.analytics.expenseRunRate)); line("Açık işler", `${data.analytics.openJobs} · kayıtlı tahmini tutar ${formatPdfMoney(data.analytics.pipelineValue)}`); line("60+ gündür hareket görülmeyen müşteriler", String(data.analytics.churnRiskCustomers.length));
      section("Mevsimsel tahsilat karşılaştırması"); if (data.peakSeason) line("Geçmişte öne çıkan ay", `${new Date(2024, data.peakSeason.monthIndex, 1).toLocaleDateString(getAppLocale(), { month: "long" })} · ${data.peakSeason.yearsObserved} gözlem · ortalama ${formatPdfMoney(data.peakSeason.averageRevenue)}`); else line("Sezon analizi", "Karşılaştırma için aynı ayda en az iki yıl kayıt gerekli"); data.seasonalTrend.forEach((row) => line(row.name, `${new Date().getFullYear()} tahsilat ${formatPdfMoney(row.currentRevenue)} (${row.currentJobs} iş) · geçen yıl ${formatPdfMoney(row.previousRevenue)} (${row.previousJobs} iş)`));
      section("Alacak yaşlandırma"); (["0-30", "31-60", "61-90", "90+"] as const).forEach((bucket) => line(`${bucket} gün · ${data.aging[bucket].customers} müşteri · ${data.aging[bucket].invoices} kayıt`, formatPdfMoney(data.aging[bucket].amount)));
      section("Planlanan / gerçekleşen iş süresi"); data.durationVariance.slice(0, 10).forEach((row) => line(row.title, `${row.actualHours.toFixed(1)} / ${row.plannedHours.toFixed(1)} sa · sapma ${row.variancePercent.toFixed(0)}%`));
      section("İş istatistikleri"); line("İş sayısı", String(data.jobs)); line("Tamamlanan", String(data.completed)); line("İptal", String(data.cancelled)); line("Ortalama tamamlanan iş süresi", `${data.averageHours.toFixed(1)} saat`); line("Toplam çalışma", `${(data.totalSeconds / 3600).toFixed(1)} saat`);
      section("Tamamlanan iş kayıtlı maliyet analizi"); line("İş bedeli toplamı", formatPdfMoney(data.contributionTotals.revenue)); line("Kaydedilmiş malzeme maliyeti", formatPdfMoney(data.contributionTotals.material)); line("İşlere bağlanmış giderler", formatPdfMoney(data.contributionTotals.linkedExpenses)); line("Kayıtlı maliyetler sonrası fark", formatPdfMoney(data.contributionTotals.recordedContribution)); data.jobContribution.forEach((row) => line(row.title, `Fark ${formatPdfMoney(row.recordedContribution)} · Malzeme ${formatPdfMoney(row.material)} · Bağlı gider ${formatPdfMoney(row.linkedExpenses)}`));
      section("Ekip özeti"); if (!data.staff.length) line("Bu ay kayıt", "Yok"); else data.staff.forEach((row) => line(`${row.name} · ${row.hours.toFixed(1)} sa`, `Hakediş ${formatPdfMoney(row.earned)} · Ödeme ${formatPdfMoney(row.paid)}`));
      section("Puantaj zaman analizi"); if (!data.attendanceStats.length) line("Vardiya", "Bu ay puantaj kaydı yok"); else data.attendanceStats.forEach((row) => line(row.name, `${row.hours.toFixed(1)} saat toplam · ${row.averageDailyHours.toFixed(1)} saat/gün · ${row.shifts} vardiya`));
      section("Tekrar iş analizi"); if (!data.repeatWork.length) line("Tekrar müşteri", "Birden fazla tamamlanmış işi olan müşteri kaydı yok"); else data.repeatWork.forEach((row) => line(row.name, `${row.completedJobs} tamamlanan iş · ${row.averageGapDays === null ? "aralık hesaplanamadı" : `ortalama ${row.averageGapDays.toFixed(0)} gün aralık`} · son iş ${row.lastWorkDays} gün önce`));
      if (data.bestHour) line("En yoğun iş tamamlama saati", `${["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"][data.bestHour.weekday]} · ${data.bestHour.hour}:00 · ${data.bestHour.count} iş`);
      section("En iyi 5 müşteri"); if (!data.topCustomers.length) line("Tahsilat", "Yok"); else data.topCustomers.forEach((row, index) => line(`${index + 1}. ${row.customer.name}`, formatPdfMoney(row.income)));
      section("Ekipman kullanımı"); if (!data.equipmentUse.length) line("Kullanım", "Kayıt yok"); else data.equipmentUse.forEach((row) => line(row.name, `${row.uses} iş`));
      section("Gider kategorileri"); if (!data.expenseCategories.length) line("Gider", "Yok"); else data.expenseCategories.forEach((row) => line(row.name, formatPdfMoney(row.value)));
      flushSection();
      finishPdfTables(doc, pdfText, "Uygulama kayıtlarından oluşturulmuştur.");
      const name = `yevmiye-finans-aylik-rapor-${month}.pdf`;
      if (share) {
        const blob = doc.output("blob"), file = new File([blob], name, {type:"application/pdf"});
        if (navigator.canShare?.({files:[file]})) await navigator.share({files:[file],title:"Aylık muhasebe raporu"});
        else await saveFile(blob,name,true);
      } else { doc.save(name); toast.success("Aylık PDF raporu indirildi."); }
    } catch { toast.error("PDF oluşturulamadı."); }
  }
  async function exportCsv(format: "csv" | "xlsx" = "csv") {
    const rows: string[][] = [["Bölüm", "Gösterge", "Değer"], ["Rapor kapsamı", "Usta / işletme profili", businessProfile.activeProfile?.name ?? "Profil belirtilmemiş"], ["Rapor kapsamı", "Dönem", month], ["Analitik", "3 tam ay ortalama tahsilat çalışma hızı TRY", String(data.analytics.revenueRunRate)], ["Analitik", "3 tam ay ortalama gider TRY", String(data.analytics.expenseRunRate)], ["Analitik", "Geçmiş tahsilat aralığı TRY", `${data.analytics.revenueRange[0]} - ${data.analytics.revenueRange[1]}`], ["Analitik", "Açık iş sayısı", String(data.analytics.openJobs)], ["Analitik", "Açık işler kayıtlı tahmini tutar TRY", String(data.analytics.pipelineValue)], ...data.analytics.funnelStatuses.map((row) => ["İş hunisi", row.status, String(row.count)]), ...data.analytics.churnRiskCustomers.map((row) => ["Müşteri geri kazanım", row.name, `${row.daysSince} gündür hareket yok; tahsilat ${row.collected} TRY`]), ["Finans", "Brüt iş/alacak tahakkuk TRY", String(data.grossAccrued)], ["Finans", "Tahsilat TRY", String(data.summary.income)], ["Finans", "Gider TRY", String(data.summary.expense)], ["Finans", "Hak edilen yevmiye TRY", String(data.payrollEarned)], ["Finans", "Yevmiye ödeme ve avans TRY", String(data.payrollOutflow)], ["Finans", "Net nakit akışı TRY", String(data.summary.net)], ["İş", "Toplam", String(data.jobs)], ["İş", "Tamamlanan", String(data.completed)], ["İş", "Ortalama süre saat", String(data.averageHours)], ["İş maliyet analizi", "İş bedeli TRY", String(data.contributionTotals.revenue)], ["İş maliyet analizi", "Malzeme maliyeti TRY", String(data.contributionTotals.material)], ["İş maliyet analizi", "Bağlı gider TRY", String(data.contributionTotals.linkedExpenses)], ["İş maliyet analizi", "Kayıtlı maliyetler sonrası fark TRY", String(data.contributionTotals.recordedContribution)], ...data.jobContribution.map((row) => ["İş maliyet analizi", row.title, `Bedel ${row.revenue}; malzeme ${row.material}; bağlı gider ${row.linkedExpenses}; kayıtlı maliyetler sonrası fark ${row.recordedContribution}`]), ...data.topCustomers.map((row) => ["Müşteri", row.customer.name, String(row.income)]), ...data.staff.map((row) => ["Personel", row.name, `${row.hours.toFixed(1)} saat; hakediş ${row.earned}; ödeme ${row.paid}`]), ...data.equipmentUse.map((row) => ["Ekipman", row.name, `${row.uses} iş`]), ...data.expenseCategories.map((row) => ["Gider kategorisi", row.name, String(row.value)]), ...(bankVault.unlocked ? data.bankRows.map((row) => ["Kasa hareketi", `${row.date} · ${row.counterparty}`, `${row.direction === "incoming" ? "Gelen" : "Giden"} · ${row.amount} ${bankAccounts.data?.find((item) => item.id === row.account_id)?.currency || "TRY"} · ${row.description}`]) : [])];
    rows.push(...(["0-30", "31-60", "61-90", "90+"] as const).map((bucket) => ["Alacak yaşlandırma", `${bucket} gün`, `${data.aging[bucket].amount} TRY; ${data.aging[bucket].customers} müşteri; ${data.aging[bucket].invoices} kayıt`]));
    rows.push(...data.trendMonths.map((row) => ["12 aylık trend", row.key, `Tahsilat ${row.income} TRY; gider ${row.expense} TRY; iş ${row.jobs}`]));
    rows.push(...data.durationVariance.map((row) => ["Süre sapması", row.title, `Plan ${row.plannedHours} saat; gerçekleşen ${row.actualHours.toFixed(2)} saat; sapma ${row.variancePercent.toFixed(1)}%`]));
    rows.push(...data.attendanceStats.map((row) => ["Puantaj zaman analizi", row.name, `${row.hours.toFixed(2)} saat; ${row.averageDailyHours.toFixed(2)} saat/gün; ${row.shifts} vardiya`]));
    rows.push(...data.repeatWork.map((row) => ["Tekrar iş analizi", row.name, `${row.completedJobs} tamamlanan iş; ortalama aralık ${row.averageGapDays === null ? "hesaplanamadı" : `${row.averageGapDays.toFixed(1)} gün`}; son iş ${row.lastWorkDays} gün önce`]));
    rows.push(...data.vatSummary.map((row) => ["KDV özeti", `%${row.rate}`, `${row.count} kayıt; matrah ${row.base} TRY; KDV ${row.vat} TRY; toplam ${row.gross} TRY`]));
    rows.push(...data.seasonalTrend.map((row) => ["Yıllık mevsimsel karşılaştırma", row.name, `${new Date().getFullYear()} tahsilat ${row.currentRevenue} TRY (${row.currentJobs} iş); geçen yıl ${row.previousRevenue} TRY (${row.previousJobs} iş)`]));
    if (data.peakSeason) rows.push(["Mevsimsellik", "Geçmişte öne çıkan ay", `${new Date(2024, data.peakSeason.monthIndex, 1).toLocaleDateString(getAppLocale(), { month: "long" })}; ${data.peakSeason.yearsObserved} gözlem; ortalama ${data.peakSeason.averageRevenue} TRY`]);
    if (format === "xlsx") {
      void downloadReportWorkbook("Aylık finans raporu", "yevmiye-finans-aylik-rapor-" + month,
        [{label:"Bölüm",width:26},{label:"Gösterge",width:55},{label:"Değer",width:55,kind:"number"}],
        rows.slice(1).map(row => [row[0] ?? "", row[1] ?? "", /^-?\d+(\.\d+)?$/.test(row[2] ?? "") ? Number(row[2]) : row[2] ?? ""]),
        {period:month,groupBy:0,business:{name:businessProfile.activeProfile?.name || APP_NAME},
         summary:[{label:"Tahsilat",value:data.summary.income,kind:"money"},{label:"Gider",value:data.summary.expense,kind:"money"},
          {label:"Net",value:data.summary.net,kind:"money"}]});
      return;
    }
    const csv = buildSafeCsv(rows, ";"); await saveFile(new Blob([csv], { type: "text/csv;charset=utf-8" }), `yevmiye-finans-aylik-rapor-${month}.csv`);
  }
  return <div className="mx-auto max-w-5xl space-y-4 pb-8"><header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Analiz ve raporlar</p><h1 className="text-2xl font-bold capitalize">{title}</h1><Disclaimer /></div><div className="flex gap-2"><Button variant="outline" size="icon" aria-label="Önceki ay" onClick={() => shift(-1)}><ChevronLeft/></Button><Button variant="outline" size="icon" aria-label="Sonraki ay" onClick={() => shift(1)}><ChevronRight/></Button><input aria-label="Rapor ayı" type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="rounded-xl border bg-secondary px-2 text-sm"/></div></header>
    {loading ? <div className="rounded-2xl border bg-card p-8 text-center text-muted-foreground">Rapor verileri yükleniyor…</div> : <>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{[["Brüt iş/alacak",data.grossAccrued,"text-sky-600"],["Tahsilat",data.summary.income,"text-emerald-600"],["Gider",data.summary.expense,"text-rose-600"],["Hak edilen yevmiye",data.payrollEarned,"text-amber-600"],["Net nakit akışı",data.summary.net,data.summary.net<0?"text-destructive":"text-primary"],["Tamamlanan işler",data.completed,"text-sky-600"]].map(([label,value,tone])=><div key={String(label)} className="rounded-2xl border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className={`num mt-1 text-xl font-bold ${tone}`}>{typeof value === "number" && String(label) !== "Tamamlanan işler" ? formatTL(value) : value}</p></div>)}</section>
      <section className="grid gap-3 lg:grid-cols-3">
        <article className="rounded-2xl border bg-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-primary">Öngörü · son 3 tam ay</p><h2 className="mt-1 font-semibold">Aylık tahsilat çalışma hızı</h2><p className="num mt-3 text-2xl font-bold">{formatTL(data.analytics.revenueRunRate)}</p><p className="mt-1 text-xs text-muted-foreground">Geçmiş aralık: {formatTL(data.analytics.revenueRange[0])} – {formatTL(data.analytics.revenueRange[1])}</p><div className="mt-3 border-t pt-3 text-sm"><ReportLine label="Ortalama gider" value={formatTL(data.analytics.expenseRunRate)}/><ReportLine label="Tahmini net nakit" value={formatTL(data.analytics.revenueRunRate-data.analytics.expenseRunRate)}/></div><p className="mt-2 text-[11px] text-muted-foreground">Basit geçmiş ortalamasıdır; gelecek gelir garantisi değildir. Eksik kayıtlar tahmini etkiler.</p></article>
        <article className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">İş akışı hunisi</h2><p className="mb-3 text-xs text-muted-foreground">Tüm kayıtlı işlerin güncel durum dağılımı</p><div className="space-y-2">{data.analytics.funnelStatuses.map((row)=><ReportLine key={row.status} label={row.status} value={row.count}/>)}</div><div className="mt-3 rounded-xl bg-secondary/60 p-3"><p className="text-xs text-muted-foreground">Açık işlerde kayıtlı tahmini tutar</p><p className="num mt-1 text-lg font-bold">{formatTL(data.analytics.pipelineValue)}</p><p className="text-xs text-muted-foreground">{data.analytics.openJobs} açık iş</p></div></article>
        <article className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">Müşteri geri kazanım fırsatları</h2><p className="mb-3 text-xs text-muted-foreground">En az bir iş kaydı olup 60+ gündür hareket görünmeyen müşteriler</p><div className="space-y-2">{data.analytics.churnRiskCustomers.length?data.analytics.churnRiskCustomers.map((row)=><ReportLine key={row.id} label={row.name} value={`${row.daysSince} gündür sessiz · ${formatTL(row.collected)} tahsilat`} />):<p className="py-4 text-sm text-muted-foreground">Bu ölçüte uyan müşteri yok.</p>}</div><p className="mt-2 text-[11px] text-muted-foreground">Bu bir churn tahmini değildir; yalnızca kayıtlı son hareket tarihine göre hatırlatma listesidir.</p></article>
      </section>
      <section className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
        <article className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">12 aylık gelir, gider ve iş trendi</h2><p className="mb-2 text-xs text-muted-foreground">Yalnızca kayıtlı tahsilat, gider ve iş tarihleri</p><div className="h-64"><Suspense fallback={<div className="h-full rounded bg-muted" aria-label="Grafik yükleniyor"/>}><ReportTrendChart rows={data.trendMonths}/></Suspense></div><div className="mt-3 border-t pt-2"><p className="mb-1 text-xs font-semibold">Gider kategorisi eğilimi · son 3 ay / önceki 3 ay</p>{data.expenseTrend.length?data.expenseTrend.map((row)=><ReportLine key={row.name} label={row.name} value={`${row.change>=0?"+":""}${row.change.toFixed(0)}% · ${formatTL(row.recent)}/ay`}/>):<p className="text-xs text-muted-foreground">Karşılaştırma için yeterli gider kaydı yok.</p>}</div></article>
        <article className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">Alacak yaşlandırma</h2><p className="mb-3 text-xs text-muted-foreground">Ödemeler FIFO ile en eski borçlardan düşülür.</p><div className="space-y-1">{(["0-30","31-60","61-90","90+"] as const).map((bucket)=><ReportLine key={bucket} label={`${bucket} gün · ${data.aging[bucket].customers} müşteri`} value={`${formatTL(data.aging[bucket].amount)} · ${data.aging[bucket].invoices} kayıt`}/>)}</div><div className="mt-3 rounded-xl bg-destructive/5 p-3"><p className="text-xs text-muted-foreground">90 günden eski açık alacak</p><p className="num text-lg font-bold text-destructive">{formatTL(data.aging["90+"].amount)}</p></div><p className="mt-2 text-[10px] text-muted-foreground">Bu rapor yaşlandırma göstergesidir; tahsilat olasılığı veya resmi muhasebe sınıflandırması değildir.</p></article>
      </section>
      <section className="grid gap-3 lg:grid-cols-[1.5fr_1fr]"><article className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">Yıllık mevsimsel karşılaştırma</h2><p className="mb-2 text-xs text-muted-foreground">Bu yıl ve geçen yılın aynı ayındaki kayıtlı tahsilat ve iş sayıları</p><div className="h-56"><Suspense fallback={<div className="h-full rounded bg-muted" aria-label="Grafik yükleniyor"/>}><ReportSeasonChart rows={data.seasonalTrend}/></Suspense></div><p className="text-[11px] text-muted-foreground">İş sayıları grafiğe dahil olan tooltip verisidir. Geçmiş sezon karşılaştırması ancak en az iki ayrı yılda aynı aya ait tahsilat varsa hesaplanır.</p></article><article className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">Geçmiş sezon göstergesi</h2>{data.peakSeason?<><p className="mt-3 text-xs text-muted-foreground">En yüksek ortalama tahsilat görülen ay</p><p className="mt-1 text-2xl font-bold capitalize">{new Date(2024,data.peakSeason.monthIndex,1).toLocaleDateString(getAppLocale(),{month:"long"})}</p><p className="mt-2 text-sm">Ortalama {formatTL(data.peakSeason.averageRevenue)}</p><p className="text-xs text-muted-foreground">{data.peakSeason.yearsObserved} farklı yıl gözlemi</p></>:<p className="mt-3 text-sm text-muted-foreground">Güvenilir bir sezon ortalaması için aynı takvim ayında en az iki ayrı yıl tahsilat kaydı gerekir.</p>}<p className="mt-3 border-t pt-3 text-[11px] text-muted-foreground">Bu görünüm geçmiş kayıtları karşılaştırır; gelecek dönem garantisi veya tahmini değildir.</p></article></section>
      <section className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">Planlanan ve gerçekleşen iş süresi</h2><p className="mb-2 text-xs text-muted-foreground">Tamamlanan ve planlanan süresi kayıtlı işler · {data.durationVariance.length ? `ortalama sapma ${((data.durationVariance.reduce((sum,row)=>sum+row.variancePercent,0)/data.durationVariance.length)).toFixed(1)}%` : "karşılaştırma verisi yok"}</p>{data.durationVariance.length ? <div className="space-y-1">{data.durationVariance.slice(0,8).map((row)=><ReportLine key={row.id} label={row.title} value={`${row.actualHours.toFixed(1)} / ${row.plannedHours.toFixed(1)} sa · ${row.varianceHours>=0?"+":""}${row.varianceHours.toFixed(1)} sa (${row.variancePercent>=0?"+":""}${row.variancePercent.toFixed(0)}%)`}/>)}</div> : <p className="text-sm text-muted-foreground">Süre sapmasını hesaplamak için işlerde planlanan saat ve tamamlanan süre bulunmalıdır.</p>}</section>
      <section className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl border bg-card p-4"><h2 className="mb-3 font-semibold">İş istatistikleri</h2><div className="space-y-2 text-sm"><ReportLine label="Toplam iş" value={data.jobs}/><ReportLine label="Tamamlanan" value={data.completed}/><ReportLine label="İptal" value={data.cancelled}/><ReportLine label="Ortalama tamamlanma" value={`${data.averageHours.toFixed(1)} saat`}/><ReportLine label="Toplam çalışma" value={`${(data.totalSeconds/3600).toFixed(1)} saat`}/></div></div><div className="rounded-2xl border bg-card p-4"><h2 className="mb-3 font-semibold">En yüksek tahsilatlı müşteriler</h2>{data.topCustomers.length?<div className="h-52"><Suspense fallback={<div className="h-full rounded bg-muted" aria-label="Grafik yükleniyor"/>}><ReportCustomerChart rows={data.topCustomers}/></Suspense></div>:<p className="py-8 text-center text-sm text-muted-foreground">Bu ay tahsilat yok.</p>}</div></section>
      <section className="rounded-2xl border bg-card p-4"><h2 className="mb-1 font-semibold">Tamamlanan işlerde kayıtlı maliyet analizi</h2><p className="mb-3 text-xs text-muted-foreground">Yalnızca iş bedeli, işte kayıtlı malzeme ve o işe bağlanan giderler hesaplanır. İşçilik, genel gider ve vergiler eklenmediğinden bu değer muhasebe kârı değildir.</p><div className="space-y-2 text-sm"><ReportLine label="İş bedeli toplamı" value={formatTL(data.contributionTotals.revenue)}/><ReportLine label="Malzeme maliyeti" value={formatTL(data.contributionTotals.material)}/><ReportLine label="Bağlı gider" value={formatTL(data.contributionTotals.linkedExpenses)}/><ReportLine label="Kayıtlı maliyetler sonrası fark" value={formatTL(data.contributionTotals.recordedContribution)}/>{data.jobContribution.map((row)=><ReportLine key={row.id} label={row.title} value={`Fark ${formatTL(row.recordedContribution)} · maliyet ${formatTL(row.material + row.linkedExpenses)}`}/>)}</div>{!data.jobContribution.length&&<p className="pt-3 text-sm text-muted-foreground">Bu dönemde fiyatı veya maliyeti kaydedilmiş tamamlanmış iş yok.</p>}</section>
      <section className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">Gün içi tamamlanan iş yoğunluğu</h2><p className="mb-3 text-xs text-muted-foreground">İşlerin completed_at saatine ve haftanın gününe göre sayısı. {data.bestHour ? `En yoğun kayıtlı saat ${["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"][data.bestHour.weekday]} ${String(data.bestHour.hour).padStart(2,"0")}:00.` : "Grafik için saat bilgili tamamlanan iş kaydı yok."}</p><div className="overflow-x-auto"><div className="min-w-[820px]"><div className="grid grid-cols-[84px_repeat(15,minmax(0,1fr))] gap-1 text-[9px] text-muted-foreground"><span>Gün / saat</span>{data.hourHeatmap[0]?.hours.map((cell)=><span key={cell.hour} className="text-center">{String(cell.hour).padStart(2,"0")}</span>)}</div>{data.hourHeatmap.map((row)=><div key={row.weekday} className="mt-1 grid grid-cols-[84px_repeat(15,minmax(0,1fr))] gap-1"><span className="flex items-center text-[10px] text-muted-foreground">{["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"][row.weekday]}</span>{row.hours.map((cell)=><span key={cell.hour} title={`${cell.count} tamamlanan iş · ${cell.hour}:00`} aria-label={`${cell.hour}:00 saatinde ${cell.count} tamamlanan iş`} className="h-5 rounded-sm border border-border/40" style={{ backgroundColor: cell.count && data.maxHourlyCompletions ? `rgba(16,185,129,${0.12 + 0.78 * cell.count / data.maxHourlyCompletions})` : "var(--secondary)" }}/>)}</div>)}</div></div></section>
      <section className="grid gap-3 sm:grid-cols-3"><ReportList title="Personel özeti" rows={data.staff.map((row)=>({label:row.name,value:`${row.hours.toFixed(1)} sa · hakediş ${formatTL(row.earned)} · ödenen ${formatTL(row.paid)}`}))}/><ReportList title="Puantaj zaman analizi" rows={data.attendanceStats.map((row)=>({label:row.name,value:`${row.hours.toFixed(1)} sa toplam · ${row.averageDailyHours.toFixed(1)} sa/gün · ${row.shifts} vardiya`}))}/><ReportList title="Ekipman kullanımı" rows={data.equipmentUse.map((row)=>({label:row.name,value:`${row.uses} iş`}))}/></section>
      <ReportList title="Tekrar iş analizi · en sık dönen müşteriler" rows={data.repeatWork.map((row)=>({label:row.name,value:`${row.completedJobs} tamamlanan iş · ${row.averageGapDays===null?"ortalama aralık yok":`ortalama ${row.averageGapDays.toFixed(0)} gün`} · son iş ${row.lastWorkDays} gün önce`}))}/>
      <section className="space-y-3 rounded-2xl border bg-card p-4"><div><h2 className="font-semibold">Kasa &amp; Para Akışı</h2><p className="text-xs text-muted-foreground">Kişisel kasa hareketleri bu cihazda şifreli saklanır; parola açıksa yalnızca doğrulamadan sonra görünür.</p></div>
{bankVault.passwordProtected && !bankVault.unlocked && <><form className="flex flex-col gap-2 sm:flex-row" onSubmit={(event)=>{event.preventDefault();void bankVault.unlock(bankPassphrase).then(()=>{setBankPassphrase("");toast.success("Kasa hareketleri rapora eklendi.");}).catch((error:unknown)=>toast.error(error instanceof Error?error.message:"Kasa açılamadı."));}}><Input type="password" autoComplete="current-password" minLength={6} value={bankPassphrase} onChange={(event)=>setBankPassphrase(event.target.value)} placeholder="Kasa parolası" aria-label="Kasa parolası"/><Button className="min-h-12" disabled={bankVault.busy||!bankPassphrase}>{bankVault.busy?"Açılıyor…":"Kasayı aç"}</Button>{bankVault.biometricReady&&<Button type="button" variant="outline" className="min-h-12" disabled={bankVault.busy} onClick={()=>void bankVault.unlockBiometric().then(()=>toast.success("Kasa açıldı.")).catch((error:unknown)=>toast.error(error instanceof Error?error.message:"Kasa açılamadı."))}>Biyometriyle aç</Button>}</form><div className="flex flex-wrap items-center gap-2"><p className="text-xs text-destructive">Parola unutulursa kurtarma mümkün değildir; sıfırlama cihazdaki kasa verilerini siler.</p><Button type="button" variant="ghost" className="min-h-12" onClick={()=>{if(window.confirm("Kasa parolasını sıfırlamak mevcut kasa hesaplarını ve hareketlerini bu cihazdan kalıcı olarak siler. Devam edilsin mi?"))void bankVault.erase().then(()=>bankVault.create("")).then(()=>toast.success("Boş kasa oluşturuldu."));}}>Kasayı sil ve sıfırla</Button></div></>}
{!bankVault.unlocked && !bankVault.passwordProtected && <p className="text-sm text-muted-foreground">Kasa verileri hazırlanıyor…</p>}
{bankVault.unlocked && <>{data.bankByCurrency.length?<div className="grid gap-2 sm:grid-cols-2">{data.bankByCurrency.map((row)=><div key={row.currency} className="rounded-xl bg-secondary/60 p-3 text-sm"><p className="font-semibold">{row.currency} · {data.bankRows.filter((movement)=>(bankAccounts.data?.find((item)=>item.id===movement.account_id)?.currency||"TRY")===row.currency).length} hareket</p><p className="mt-1 text-emerald-700 dark:text-emerald-300">Gelen {new Intl.NumberFormat(getAppLocale(),{style:"currency",currency:row.currency}).format(row.incoming)}</p><p className="text-rose-700 dark:text-rose-300">Giden {new Intl.NumberFormat(getAppLocale(),{style:"currency",currency:row.currency}).format(row.outgoing)}</p></div>)}</div>:<p className="text-sm text-muted-foreground">Bu dönemde kasa hareketi bulunmuyor.</p>}{data.bankRows.length>0&&<div className="max-h-80 space-y-2 overflow-y-auto">{data.bankRows.map((row)=><div key={row.id} className="flex items-start justify-between gap-3 border-t py-2 text-sm"><div className="min-w-0"><p className="font-medium">{row.counterparty||"Taraf belirtilmemiş"} · {row.date}</p><p className="break-words text-xs text-muted-foreground">{row.description||"Açıklama yok"}</p></div><strong className={`num shrink-0 ${row.direction==="incoming"?"text-emerald-700 dark:text-emerald-300":"text-rose-700 dark:text-rose-300"}`}>{row.direction==="incoming"?"+":"−"}{new Intl.NumberFormat(getAppLocale(),{style:"currency",currency:bankAccounts.data?.find((item)=>item.id===row.account_id)?.currency||"TRY"}).format(row.amount)}</strong></div>)}</div>}</>}
</section>
      <section className="rounded-2xl border bg-card p-4"><h2 className="mb-3 font-semibold">Gider kategorileri</h2>{data.expenseCategories.length?data.expenseCategories.map((row)=><ReportLine key={row.name} label={row.name} value={formatTL(row.value)}/>):<p className="text-sm text-muted-foreground">Bu ay gider yok.</p>}</section>
      <section className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">KDV matrah özeti</h2><p className="mb-2 text-xs text-muted-foreground">Bu dönemki cari borç kayıtlarında saklanan oranlardan hesaplanır; resmi beyanname veya tahsil edilen KDV değildir.</p>{data.vatSummary.length ? <div className="space-y-1">{data.vatSummary.map((row)=><div key={row.rate} className="grid grid-cols-2 gap-x-4 rounded-lg border-b py-2 text-xs sm:grid-cols-4"><strong>KDV %{row.rate} · {row.count} kayıt</strong><span>Matrah {formatTL(row.base)}</span><span>KDV {formatTL(row.vat)}</span><span>Toplam {formatTL(row.gross)}</span></div>)}</div> : <p className="text-sm text-muted-foreground">Bu ay oranı girilmiş cari borç kaydı yok.</p>}</section>
<div className="flex flex-wrap gap-2"><Button onClick={() => void exportPdf()}><Download/>PDF raporu indir</Button><Button variant="outline" onClick={() => void exportPdf(true)}>Muhasebeciye paylaş</Button><Button variant="outline" onClick={() => void exportCsv("xlsx")}><FileSpreadsheet/>Excel indir</Button><Button variant="outline" onClick={() => void exportCsv()}><FileSpreadsheet/>Excel uyumlu CSV</Button></div><p className="text-[11px] text-muted-foreground">Rapor, hesabınızın erişebildiği kayıtlardan üretilir; Excel uyumlu CSV dosyası kullanır ve resmi muhasebe/vergi beyannamesi değildir.</p>
    </>}</div>;
}
function ReportLine({ label, value }: { label: string; value: React.ReactNode }) { return <div className="flex items-center justify-between gap-3 border-b py-2 last:border-0"><span className="text-muted-foreground">{label}</span><strong className="num text-right">{value}</strong></div>; }
function ReportList({ title, rows }: { title: string; rows: Array<{ label: string; value: string }> }) { return <div className="rounded-2xl border bg-card p-4"><h2 className="mb-2 font-semibold">{title}</h2>{rows.length?rows.map((row)=><ReportLine key={row.label} {...row}/>):<p className="py-4 text-sm text-muted-foreground">Bu ay kayıt yok.</p>}</div>; }
