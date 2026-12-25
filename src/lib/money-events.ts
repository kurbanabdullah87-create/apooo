import type { Expense, Tx } from "./finance";
import { payrollEntryAmount, type WorkRecord } from "./work";

export type MoneyEvent = {
  key: string;
  source: string;
  date: string;
  description: string;
  amount: number;
  currency: string | null;
  effect: "cash" | "record";
};

const currencyOf = (value: unknown) => {
  const code = String(value ?? "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : null;
};

export function moneyEvents(transactions: Tx[], expenses: Expense[], records: WorkRecord[]): MoneyEvent[] {
  const events: MoneyEvent[] = [];
  const add = (event: MoneyEvent) => {
    if (Number.isFinite(event.amount) && event.amount !== 0) events.push(event);
  };
  for (const row of transactions) {
    add({ key: "transaction:" + row.id, source: row.kind === "payment" ? "Tahsilat" : "Cari borç",
      date: row.occurred_on, description: row.description || row.customer_id,
      amount: Number(row.amount), currency: currencyOf("currency" in row ? row.currency : null),
      effect: row.kind === "payment" ? "cash" : "record" });
  }
  for (const row of expenses) {
    add({ key: "expense:" + row.id, source: "Gider", date: row.occurred_on,
      description: row.description || row.category, amount: Number(row.amount),
      currency: currencyOf("currency" in row ? row.currency : null), effect: "cash" });
  }
  for (const row of records) {
    const p = row.payload;
    if (p.trashed_at) continue;
    let amount = 0, source = "", effect: MoneyEvent["effect"] = "record";
    if (row.kind === "job") { amount = Number(p.price ?? 0); source = "İş bedeli"; }
    if (row.kind === "job") {
      const cost = Number(p.material_cost ?? 0) + Number(p.other_expense_cost ?? 0);
      if (cost > 0) add({ key: "job-cost:" + row.id, source: "İş maliyet kaydı", amount: cost,
        currency: currencyOf(p.currency), date: String(p.date ?? row.created_at.slice(0, 10)),
        description: String(p.title || "İş"), effect: "record" });
    }
    if (row.kind === "offer") { amount = Number(p.total ?? 0); source = "Teklif"; }
    if (row.kind === "payroll") { amount = payrollEntryAmount(p); source = "Yevmiye hak edişi"; }
    if (row.kind === "advance") { amount = Number(p.amount ?? 0); source = "Avans"; effect = "cash"; }
    if (row.kind === "payment") { amount = Number(p.amount ?? 0); source = "Yevmiye ödemesi"; effect = "cash"; }
    if (row.kind === "stock_movement") {
      amount = Number(p.quantity ?? 0) * Number(p.unit_cost ?? 0); source = "Stok hareket değeri";
    }
    if (!source) continue;
    add({ key: row.kind + ":" + row.id, source, effect, amount,
      currency: currencyOf(p.currency), date: String(p.date ?? row.created_at.slice(0, 10)),
      description: String(p.title || p.workplace_name || p.name || p.notes || source) });
  }
  return events.sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
}
