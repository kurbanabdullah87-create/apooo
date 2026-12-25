export type SavingsMovement = { goalId: string; amountMinor: number; direction: "deposit" | "withdraw"; createdAt?: string };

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

export function reachedSavingsGoal(goalId: string, target: number, movements: SavingsMovement[]): boolean {
  if (target <= 0) return false;
  let balance = 0;
  return movements.filter(m => m.goalId === goalId)
    .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""))
    .some(m => {
      balance += m.direction === "deposit" ? m.amountMinor : -m.amountMinor;
      return balance >= target;
    });
}

export function formatSavingsUnit(minor: number, currency: string): string {
  if (currency === "XAU_GRAM") return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(minor / 100) + " g altın";
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(minor / 100);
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

export function roundupSavings(amountMinor: number, stepMinor: number): number {
  if (!Number.isSafeInteger(amountMinor) || !Number.isSafeInteger(stepMinor) || amountMinor < 0 || stepMinor <= 0) return 0;
  return (stepMinor - amountMinor % stepMinor) % stepMinor;
}

export function emergencyFundTarget(monthlyMinor: number, months: number): number {
  if (!Number.isSafeInteger(monthlyMinor) || monthlyMinor < 0 || ![3, 4, 5, 6].includes(months)) return 0;
  return monthlyMinor * months;
}

export function savingsToday(): string {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
