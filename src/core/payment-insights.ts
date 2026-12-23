import type { Tx } from "@/lib/finance";

const DAY = 86_400_000;
const day = (value: string) => Date.parse(`${value}T12:00:00Z`);

export function paymentInsights(rows: Tx[], dueDays: number, today: string) {
  const events = rows
    .filter(
      (row) =>
        Number.isFinite(row.amount) && row.amount > 0 && Number.isFinite(day(row.occurred_on)),
    )
    .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  const debts: { due: number; remaining: number }[] = [];
  const delays: number[] = [];
  for (const event of events) {
    if (event.kind === "debt") {
      debts.push({ due: day(event.occurred_on) + dueDays * DAY, remaining: event.amount });
      continue;
    }
    let payment = event.amount;
    for (const debt of debts) {
      const applied = Math.min(payment, debt.remaining);
      if (applied <= 0) continue;
      debt.remaining -= applied;
      payment -= applied;
      delays.push(Math.max(0, Math.round((day(event.occurred_on) - debt.due) / DAY)));
      if (payment <= 0) break;
    }
  }
  const outstanding = debts.reduce((sum, debt) => sum + debt.remaining, 0);
  if (!debts.length) return { score: null, prediction: null, outstanding };
  const now = day(today);
  const overdue = debts.reduce((sum, debt) => sum + (debt.due < now ? debt.remaining : 0), 0);
  const paid = events
    .filter((event) => event.kind === "payment")
    .reduce((sum, event) => sum + event.amount, 0);
  const billed = events
    .filter((event) => event.kind === "debt")
    .reduce((sum, event) => sum + event.amount, 0);
  const coverage = Math.min(1, paid / billed);
  const lateness = delays.length
    ? delays.reduce((sum, value) => sum + value, 0) / delays.length
    : 0;
  const score = Math.max(
    0,
    Math.min(100, Math.round(100 * coverage - (40 * overdue) / billed - Math.min(25, lateness))),
  );
  const open = debts.find((debt) => debt.remaining > 0);
  const projected = open ? open.due + Math.round(lateness) * DAY : 0;
  const prediction =
    open && delays.length >= 2 && projected >= now
      ? new Date(projected).toISOString().slice(0, 10)
      : null;
  return { score, prediction, outstanding };
}
