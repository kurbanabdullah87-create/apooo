export type BudgetEnvelope = { category: string; monthly_limit: number; carry_over: boolean; created_at: string };
export type BudgetExpense = { category: string; amount: number; occurred_on: string };

export function categoryBudget(envelope: BudgetEnvelope, expenses: BudgetExpense[], month: string, addition = 0) {
  const limit = Math.round(Number(envelope.monthly_limit) * 100);
  const spending = new Map<string, number>();
  for (const e of expenses) {
    if (e.category !== envelope.category) continue;
    const period = e.occurred_on.slice(0, 7);
    spending.set(period, (spending.get(period) || 0) + Math.round(Number(e.amount) * 100));
  }
  let carry = 0;
  if (envelope.carry_over) {
    const [year = 0, m = 0] = envelope.created_at.slice(0, 7).split("-").map(Number);
    const [endYear = 0, endMonth = 0] = month.split("-").map(Number);
    const start = year * 12 + m - 1, end = endYear * 12 + endMonth - 1;
    for (let i = start; i < end && i < start + 1200; i++) {
      const key = Math.floor(i / 12) + "-" + String(i % 12 + 1).padStart(2, "0");
      carry = Math.max(0, carry + limit - (spending.get(key) || 0));
    }
  }
  const available = limit + carry, spent = spending.get(month) || 0, projected = spent + Math.max(0, addition);
  return { available, spent, projected, remaining: available - projected, over: projected > available };
}
