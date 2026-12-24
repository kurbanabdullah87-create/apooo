import { customerBalance, EXPENSE_LABELS, formatTL, overdueAmount, type Expense as FinanceExpense, type Tx } from "@/lib/finance";
import { normalizeCommand } from "./assistant-planning";

type Entry = { title?: unknown; status?: unknown; date?: unknown; price?: unknown; planned_hours?: unknown; actual_hours?: unknown; notes?: unknown; customer_id?: unknown };
type Expense = { amount: number; occurred_on: string };

export function duplicateAmounts(rows: Expense[]) {
  const counts = new Map<string, { amount: number; date: string; count: number }>();
  for (const row of rows) {
    if (!Number.isFinite(row.amount) || row.amount <= 0) continue;
    const key = `${row.occurred_on}:${row.amount.toFixed(2)}`;
    const current = counts.get(key) ?? { amount: row.amount, date: row.occurred_on, count: 0 };
    current.count++;
    counts.set(key, current);
  }
  return [...counts.values()].filter((row) => row.count > 1).sort((a, b) => b.count - a.count);
}

export function priorityJobs(rows: Entry[], today: string) {
  return rows.filter((row) => !["Tamamlandı", "İptal"].includes(String(row.status))).map((row) => {
    const date = String(row.date ?? "").slice(0, 10);
    const overdue = date && date < today ? 2 : date === today ? 1 : 0;
    const value = Math.max(0, Number(row.price) || 0);
    return { row, score: overdue, value, date };
  }).sort((a, b) => b.score - a.score || b.value - a.value || (a.date || "9999").localeCompare(b.date || "9999"));
}

export function searchNotes(query: string, rows: Entry[]) {
  const ignored = new Set(["ara", "notlar", "notlari", "gecmis", "goster", "bul", "isler"]);
  const words = [...new Set(normalizeCommand(query).match(/[a-z]{3,}/g) ?? [])].filter((word) => !ignored.has(word));
  return rows.map((row) => {
    const content = normalizeCommand(`${row.title ?? ""} ${row.notes ?? ""}`);
    return { row, score: words.filter((word) => content.includes(word)).length };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 5).map((item) => item.row);
}

export function messageDraft(kind: "approval" | "delay" | "reminder", name: string) {
  const greeting = name.trim() ? `Merhaba ${name.trim()},` : "Merhaba,";
  const body = { approval: "paylaştığımız iş planını onaylamanızı rica ederiz.", delay: "iş planında bir gecikme yaşanacak. Yeni zamanı sizinle paylaşacağız.", reminder: "planlanan işimiz için kısa bir hatırlatma iletmek istedik." };
  return `${greeting} ${body[kind]} İyi günler dileriz.`;
}

export function materialSuggestions(text: string) {
  const q = normalizeCommand(text);
  const catalog: [RegExp, string[]][] = [
    [/boya|badana/, ["Boya", "Rulo", "Fırça", "Maskeleme bandı"]],
    [/tesisat|musluk|boru/, ["Uygun bağlantı parçaları", "Conta", "Sızdırmazlık malzemesi"]],
    [/bahce|cim|bicle/, ["Atık toplama çuvalı", "Uygun bakım sarfları"]],
    [/fayans|seramik/, ["Seramik", "Uygun yapıştırıcı", "Derz dolgusu"]],
  ];
  return [...new Set(catalog.filter(([pattern]) => pattern.test(q)).flatMap(([, items]) => items))];
}

export function historyEstimate(rows: Entry[], now = new Date()) {
  const completed = rows.filter((row) => row.status === "Tamamlandı");
  const hours = completed.map((row) => Number(row.actual_hours ?? row.planned_hours)).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  const dates = completed.map((row) => Date.parse(String(row.date ?? ""))).filter(Number.isFinite).sort((a, b) => a - b);
  const gaps = dates.slice(1).map((date, i) => Math.round((date - dates[i]!) / 86400000)).filter((n) => n > 0);
  const median = (values: number[]) => values.length ? values[Math.floor(values.length / 2)]! : null;
  const interval = median(gaps.sort((a, b) => a - b));
  return { hours: median(hours), interval, nextDate: interval && dates.length ? new Date(Math.max(now.getTime(), dates.at(-1)! + interval * 86400000)).toISOString().slice(0, 10) : null, samples: completed.length };
}

export function contractGaps(text: string) {
  const q = normalizeCommand(text);
  return [["Fiyat", /fiyat|bedel|ucret|tl|₺/], ["Süre", /sure|gun|hafta|ay|tarih/], ["Kapsam", /kapsam|is tanimi|yapilacak/]]
    .filter(([, pattern]) => !(pattern as RegExp).test(q)).map(([label]) => String(label));
}

export function cashStress(income: number, expenses: number, drop: number) {
  const adjusted = income * (1 - Math.min(100, Math.max(0, drop)) / 100);
  return { income: adjusted, net: adjusted - expenses };
}

export const assistantQuestions = [
  { id: "today", label: "Bugün ne kadar kazandım?" },
  { id: "expenses", label: "Bu ay en çok gider hangi kalemde?" },
  { id: "due", label: "Vadesi yaklaşan alacaklarım" },
  { id: "debt", label: "En çok borcu olan müşteriler" },
  { id: "profit", label: "Bu ayın kârlılığı" },
] as const;

export type AssistantQuestion = typeof assistantQuestions[number]["id"];
export type AssistantInsight = { text: string; table?: { label: string; rows: [string, string][] } };

export function financeAssistantInsights({
  day, transactions, expenses, customers, jobs,
}: {
  day: string;
  transactions: readonly Tx[];
  expenses: readonly FinanceExpense[];
  customers: readonly { id: string; name: string; payment_due_days?: number | null }[];
  jobs: readonly { created_at: string; payload: Record<string, unknown> }[];
}): Record<AssistantQuestion, AssistantInsight> {
  const month = day.slice(0, 7);
  const sum = (items: readonly { amount: number }[]) => items.reduce((total, row) => total + Number(row.amount), 0);
  const payments = transactions.filter((tx) => tx.kind === "payment");
  const income = sum(payments.filter((tx) => tx.occurred_on === day));
  const dailyExpenses = sum(expenses.filter((expense) => expense.occurred_on === day));
  const monthExpenses = expenses.filter((expense) => expense.occurred_on.startsWith(month));
  const categories = new Map<string, number>();
  for (const expense of monthExpenses) {
    const category = EXPENSE_LABELS[expense.category] ?? expense.category;
    categories.set(category, (categories.get(category) ?? 0) + Number(expense.amount));
  }
  const byCategory = [...categories].sort((a, b) => b[1] - a[1]);
  const perCustomer = new Map<string, Tx[]>();
  for (const tx of transactions) {
    const rows = perCustomer.get(tx.customer_id) ?? [];
    rows.push(tx);
    perCustomer.set(tx.customer_id, rows);
  }
  const currentDate = new Date(day + "T12:00:00");
  const oneWeek = new Date(currentDate);
  oneWeek.setDate(oneWeek.getDate() + 7);
  const due = customers.map((customer) => {
    const rows = perCustomer.get(customer.id) ?? [];
    const dueDays = customer.payment_due_days ?? 15;
    return [customer.name, Math.max(0, overdueAmount(rows, oneWeek, dueDays) - overdueAmount(rows, currentDate, dueDays))] as const;
  }).filter(([, amount]) => amount > 0).sort((a, b) => b[1] - a[1]);
  const debts = customers.map((customer) => [customer.name, customerBalance(perCustomer.get(customer.id) ?? [])] as const)
    .filter(([, amount]) => amount > 0).sort((a, b) => b[1] - a[1]);
  const linkedPayments = payments.filter((tx) => tx.occurred_on.startsWith(month) && "job_record_id" in tx && typeof tx.job_record_id === "string" && tx.job_record_id);
  const linkedExpenses = monthExpenses.filter((expense) => expense.job_record_id);
  const material = jobs.filter((row) => String(row.payload.date || row.created_at).startsWith(month))
    .reduce((total, row) => total + (Number(row.payload.material_cost) || 0), 0);
  const amounts = (list: readonly (readonly [string, number])[]): [string, string][] => list.slice(0, 5).map(([name, amount]) => [name, formatTL(amount)]);
  return {
    today: { text: "Bugünkü net tahsilat eksi gider: " + formatTL(income - dailyExpenses) + ".", table: { label: "Bugün", rows: amounts([["Tahsilat", income], ["Gider", dailyExpenses]]) } },
    expenses: byCategory[0] ? { text: "Bu ay en yüksek gider: " + byCategory[0][0] + " · " + formatTL(byCategory[0][1]) + ".", table: { label: "Giderler", rows: amounts(byCategory) } } : { text: "Bu ay gider kaydı yok." },
    due: due.length ? { text: "Önümüzdeki 7 gün içinde vadesi yaklaşan alacak: " + formatTL(due.reduce((total, [, amount]) => total + amount, 0)) + ".", table: { label: "Vadesi yaklaşan", rows: amounts(due) } } : { text: "Önümüzdeki 7 günde vadesi yaklaşan alacak yok." },
    debt: debts.length ? { text: "En yüksek borcu olan müşteriler aşağıda.", table: { label: "Müşteri bakiyesi", rows: amounts(debts) } } : { text: "Açık müşteri bakiyesi yok." },
    profit: { text: "Bu ay kayıtlı net iş kârı: " + formatTL(sum(linkedPayments) - material - sum(linkedExpenses)) + ". İşe bağlanmamış tahsilatlar dahil değildir.", table: { label: "İş kârlılığı", rows: amounts([["Bağlı tahsilat", sum(linkedPayments)], ["Malzeme", material], ["Bağlı gider", sum(linkedExpenses)]]) } },
  };
}
