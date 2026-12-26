import type { Payload } from "@/lib/work";

const words = (value: string) => new Set(value.toLocaleLowerCase("tr-TR").split(/[^\p{L}\p{N}]+/u).filter(word => word.length >= 3));

export function historicalPrice(title: string, jobs: { payload: Payload }[]) {
  const terms = words(title);
  if (!terms.size) return null;
  const materials: number[] = [];
  const prices = jobs.flatMap(({ payload: p }) => {
    if (p.status !== "Tamamlandı" || (p.currency && p.currency !== "TRY")) return [];
    const other = words(String(p.title ?? ""));
    if (![...terms].some(word => other.has(word))) return [];
    const price = Number(p.price ?? 0) || Number(p.hourly_rate ?? 0) * Number(p.planned_hours ?? 0);
    if (!Number.isFinite(price) || price <= 0) return [];
    const material = Number(p.material_cost ?? 0);
    if (Number.isFinite(material) && material > 0) materials.push(material);
    return [price];
  }).sort((a, b) => a - b);
  if (!prices.length) return null;
  const middle = Math.floor(prices.length / 2);
  const median = prices.length % 2 ? prices[middle]! : (prices[middle - 1]! + prices[middle]!) / 2;
  materials.sort((a, b) => a - b);
  const m = Math.floor(materials.length / 2);
  const materialMedian = !materials.length ? null : materials.length % 2 ? materials[m]! : (materials[m - 1]! + materials[m]!) / 2;
  return { count: prices.length, low: prices[0]!, high: prices[prices.length - 1]!, median, materialMedian };
}

export function scheduledCashFlow(
  rows: { debt_id: string; amount: number; paid_amount: number; due_on: string }[],
  debts: { id: string; direction: string }[], from: string, to: string,
) {
  const directions = new Map(debts.map(debt => [debt.id, debt.direction]));
  let incoming = 0, outgoing = 0, count = 0;
  for (const row of rows) {
    if (row.due_on < from || row.due_on > to) continue;
    const remaining = Math.max(0, Number(row.amount) - Number(row.paid_amount));
    if (!Number.isFinite(remaining) || !remaining) continue;
    const direction = directions.get(row.debt_id);
    if (direction === "receivable") incoming += remaining;
    else if (direction === "payable") outgoing += remaining;
    else continue;
    count++;
  }
  return { incoming, outgoing, net: incoming - outgoing, count };
}

export function searchAmount(value: string): number | null {
  const trimmed = value.trim().replace(/^(₺|TRY\s*)/i, "").trim();
  if (!/^\d+(?:[.,]\d+)*$/.test(trimmed)) return null;
  const normalized = trimmed.includes(",") ? trimmed.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(?:\.\d{3})+$/.test(trimmed) ? trimmed.replace(/\./g, "") : trimmed;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
}
