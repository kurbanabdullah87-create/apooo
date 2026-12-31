import { getAppLocale } from "@/lib/locale";
export type TxKind = "debt" | "payment";

export interface Tx {
  id: string;
  customer_id: string;
  kind: TxKind;
  amount: number;
  material_cost: number;
  vat_rate: number;
  occurred_on: string; // YYYY-MM-DD
  description?: string | null;
  method?: string | null;
}

export interface Expense {
  id: string;
  category: ExpenseCategory;
  amount: number;
  occurred_on: string;
  description?: string | null;
  receipt_photo_url?: string | null;
  job_record_id?: string | null;
}

export type ExpenseCategory = "yakit" | "yemek" | "hirdavat" | "vergi" | "diger";

export const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  yakit: "Yakıt",
  yemek: "Yemek",
  hirdavat: "Hırdavat",
  vergi: "Vergi",
  diger: "Diğer",
};

export const EXPENSE_FEATURE_KEYS: Partial<Record<ExpenseCategory, string>> = {
  yakit: "gider_yakit",
  yemek: "gider_yemek",
  hirdavat: "gider_hirdavat",
  vergi: "gider_vergi",
};

export function canUseExpenseCategory(category: ExpenseCategory, canUseFeature: (feature: string) => boolean) {
  if (!canUseFeature("giderler")) return false;
  const feature = EXPENSE_FEATURE_KEYS[category];
  return !feature || canUseFeature(feature);
}

export const OVERDUE_DAYS = 30;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Remaining balance = total debts - total payments. */
export function customerBalance(txs: Pick<Tx, "kind" | "amount">[]): number {
  return round2(
    txs.reduce((s, t) => s + (t.kind === "debt" ? Number(t.amount) : -Number(t.amount)), 0),
  );
}

/**
 * Splits a VAT-inclusive job price into VAT, material and net profit.
 * total is gross (KDV dahil). vatRate in percent (0, 10, 20).
 */
export function profitBreakdown(total: number, materialCost: number, vatRate: number) {
  const net = total / (1 + vatRate / 100);
  const vat = round2(total - net);
  const profit = round2(net - materialCost);
  return { vat, netOfVat: round2(net), material: round2(materialCost), profit };
}

function daysBetween(a: string, b: Date) {
  const d = new Date(a + "T00:00:00");
  return Math.floor((b.getTime() - d.getTime()) / 86_400_000);
}

/**
 * FIFO: payments settle oldest debts first. Returns unpaid portion of debts
 * older than OVERDUE_DAYS.
 */
export function overdueAmount(txs: Tx[], today: Date = new Date(), dueDays = OVERDUE_DAYS): number {
  const sorted = [...txs].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  let paid = sorted.filter((t) => t.kind === "payment").reduce((s, t) => s + Number(t.amount), 0);
  let overdue = 0;
  for (const t of sorted) {
    if (t.kind !== "debt") continue;
    const covered = Math.min(paid, Number(t.amount));
    paid -= covered;
    const open = Number(t.amount) - covered;
    if (open > 0 && daysBetween(t.occurred_on, today) > dueDays) overdue += open;
  }
  return round2(overdue);
}

export type ReceivableAgeBucket = "0-30" | "31-60" | "61-90" | "90+";

/** Remaining customer debts grouped by age, settling payments FIFO. */
export function receivableAging(txs: Tx[], today: Date = new Date()) {
  const result: Record<ReceivableAgeBucket, { amount: number; customers: Set<string>; invoices: number }> = {
    "0-30": { amount: 0, customers: new Set(), invoices: 0 },
    "31-60": { amount: 0, customers: new Set(), invoices: 0 },
    "61-90": { amount: 0, customers: new Set(), invoices: 0 },
    "90+": { amount: 0, customers: new Set(), invoices: 0 },
  };
  const sorted = [...txs].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  let paid = sorted.filter((row) => row.kind === "payment").reduce((sum, row) => sum + Number(row.amount), 0);
  for (const debt of sorted) {
    if (debt.kind !== "debt") continue;
    const amount = Number(debt.amount);
    const settled = Math.min(paid, amount);
    paid -= settled;
    const remaining = Math.max(0, amount - settled);
    if (!remaining) continue;
    const ageDays = Math.max(0, daysBetween(debt.occurred_on, today));
    const bucket: ReceivableAgeBucket = ageDays <= 30 ? "0-30" : ageDays <= 60 ? "31-60" : ageDays <= 90 ? "61-90" : "90+";
    result[bucket].amount = round2(result[bucket].amount + remaining);
    result[bucket].customers.add(debt.customer_id);
    result[bucket].invoices += 1;
  }
  return Object.fromEntries(Object.entries(result).map(([key, value]) => [key, { amount: value.amount, customers: value.customers.size, invoices: value.invoices }])) as Record<ReceivableAgeBucket, { amount: number; customers: number; invoices: number }>;
}

export const CUSTOMER_CREDIT_POLICIES = ["off", "warning", "manual", "limit", "overdue", "limit_or_overdue"] as const;
export type CustomerCreditPolicy = typeof CUSTOMER_CREDIT_POLICIES[number];
export function customerRestriction(customer: { is_blocked?: boolean; credit_limit?: number; payment_due_days?: number; credit_policy?: CustomerCreditPolicy; credit_allow_override?: boolean }, txs: Tx[]) {
  const balance = customerBalance(txs);
  const overdue = overdueAmount(txs, new Date(), customer.payment_due_days ?? 15);
  const creditLimit = Number(customer.credit_limit ?? 0);
  const policy = customer.credit_policy ?? "warning";
  const limitExceeded = creditLimit > 0 && balance > creditLimit;
  const manual = policy !== "off" && policy !== "warning" && Boolean(customer.is_blocked);
  const limit = (policy === "limit" || policy === "limit_or_overdue") && limitExceeded;
  const late = (policy === "overdue" || policy === "limit_or_overdue") && overdue > 0;
  const blocked = manual || limit || late;
  const reasons = [
    manual ? "Cari kartı elle kilitlenmiş" : "",
    (policy === "warning" || limit) && limitExceeded ? `Bakiye ${formatTL(balance)} kredi limitini (${formatTL(creditLimit)}) aşıyor` : "",
    (policy === "warning" || late) && overdue > 0 ? `${formatTL(overdue)} tutarında vadesi geçmiş alacak var` : "",
  ].filter(Boolean);
  return { blocked, canOverride: Boolean(customer.credit_allow_override), balance, creditLimit, overdue, reasons };
}

export function monthKey(date: string) {
  return date.slice(0, 7);
}

export function monthSummary(txs: Tx[], expenses: Expense[], month: string) {
  const income = txs
    .filter((t) => t.kind === "payment" && monthKey(t.occurred_on) === month)
    .reduce((s, t) => s + Number(t.amount), 0);
  const expense = expenses
    .filter((e) => monthKey(e.occurred_on) === month)
    .reduce((s, e) => s + Number(e.amount), 0);
  const receivable = Math.max(0, customerBalance(txs));
  return {
    income: round2(income),
    expense: round2(expense),
    receivable: round2(receivable),
    net: round2(income - expense),
  };
}

export function formatTL(n: number) {
  return new Intl.NumberFormat(getAppLocale(), {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatDate(d: string) {
  const includesTime = d.length > 10;
  const date = new Date(includesTime ? d : d + "T00:00:00");
  return includesTime
    ? `${date.toLocaleDateString(getAppLocale())} ${date.toLocaleTimeString(getAppLocale(), { hour: "2-digit", minute: "2-digit" })}`
    : date.toLocaleDateString(getAppLocale());
}

export function todayISO() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}
