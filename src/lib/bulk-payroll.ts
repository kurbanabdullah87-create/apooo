import type { Payload, WorkRecord } from "@/lib/work";

export function planBulkPayroll(owners: string[], from: string, to: string, workplace: WorkRecord, existing: WorkRecord[]) {
  const start = Date.parse(from + "T00:00:00Z");
  const end = Date.parse(to + "T00:00:00Z");
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start || (end - start) / 86400000 > 30) throw new Error("En fazla 31 günlük geçerli bir aralık seçin.");
  const wage = Number(workplace.payload.rate);
  const hours = Math.max(1, Number(workplace.payload.daily_hours) || 8);
  if (!Number.isFinite(wage) || wage <= 0) throw new Error("İşyeri ücretini kontrol edin.");
  const hourly = workplace.payload.pay_type === "hourly";
  const result: Array<{ owner_id: string; payload: Payload }> = [];
  const uniqueOwners = [...new Set(owners)];
  const existingKeys = new Set(existing.filter(row => row.payload.workplace_id === workplace.id)
    .map(row => JSON.stringify([row.owner_id, row.payload.date])));
  for (let time = start; time <= end; time += 86400000) {
    const date = new Date(time).toISOString().slice(0, 10);
    for (const owner_id of uniqueOwners) {
      if (existingKeys.has(JSON.stringify([owner_id, date]))) continue;
      result.push({ owner_id, payload: {
        date, days: 1, status: "Tam gün", multiplier: 1, rate: hourly ? wage * hours : wage,
        hourly_rate: hourly ? wage : wage / hours, standard_hours: hours,
        overtime_enabled: false, overtime_hours: 0, overtime_multiplier: 1.5,
        currency: String(workplace.payload.currency ?? "TRY"), workplace_id: workplace.id,
        workplace_name: String(workplace.payload.name ?? ""), notes: "",
      } });
    }
  }
  return result;
}
