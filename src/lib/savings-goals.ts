export type SavingsMovement = { goalId: string; amountMinor: number; direction: "deposit" | "withdraw" };

export function parseSavingsAmount(value: string): number | null {
  const input = value.trim();
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(input)) return null;
  const [whole = "0", fraction = ""] = input.replace(",", ".").split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(minor) && minor > 0 && minor <= 1000000000000 ? minor : null;
}

export function savingsBalance(goalId: string, movements: SavingsMovement[]): number {
  return movements.filter(m => m.goalId === goalId)
    .reduce((sum, m) => sum + (m.direction === "deposit" ? m.amountMinor : -m.amountMinor), 0);
}

export function monthlyContribution(target: number, saved: number, due: string, today: string): number {
  const [year, month] = due.split("-").map(Number);
  const [currentYear, currentMonth] = today.split("-").map(Number);
  if (!year || !month || !currentYear || !currentMonth) return 0;
  const months = Math.max(1, (year - currentYear) * 12 + month - currentMonth + 1);
  return Math.ceil(Math.max(0, target - saved) / months);
}

export function savingsProgress(target: number, saved: number): number {
  return target > 0 ? Math.min(100, Math.max(0, saved / target * 100)) : 0;
}

export function savingsToday(): string {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
