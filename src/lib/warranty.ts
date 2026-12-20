export function warrantyEndDate(startDate: string, durationDays: number) {
  const start = new Date(`${startDate.slice(0, 10)}T12:00:00`);
  if (!Number.isFinite(start.getTime()) || !Number.isInteger(durationDays) || durationDays < 1) {
    throw new Error("Garanti süresi veya başlangıç tarihi geçersiz.");
  }
  start.setDate(start.getDate() + durationDays);
  return start.toISOString().slice(0, 10);
}

export function warrantyDaysRemaining(endDate: string, now = new Date()) {
  const end = new Date(`${endDate.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(end)) return null;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.ceil((end - today) / 86_400_000);
}
