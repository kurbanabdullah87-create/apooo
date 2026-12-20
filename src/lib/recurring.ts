export type RecurringFrequency = "weekly" | "monthly" | "yearly";

export function nextRecurringDate(date: string, frequency: RecurringFrequency, interval = 1) {
  if (!Number.isInteger(interval) || interval < 1 || interval > 24)
    throw new Error("Dönem aralığı geçersiz.");
  const source = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(source.getTime())) throw new Error("Tarih geçersiz.");
  const originalDay = source.getUTCDate();
  if (frequency === "weekly") source.setUTCDate(source.getUTCDate() + interval * 7);
  if (frequency === "monthly") {
    source.setUTCDate(1);
    source.setUTCMonth(source.getUTCMonth() + interval);
    source.setUTCDate(
      Math.min(
        originalDay,
        new Date(Date.UTC(source.getUTCFullYear(), source.getUTCMonth() + 1, 0)).getUTCDate(),
      ),
    );
  }
  if (frequency === "yearly") {
    const month = source.getUTCMonth();
    source.setUTCDate(1);
    source.setUTCFullYear(source.getUTCFullYear() + interval);
    source.setUTCMonth(month);
    source.setUTCDate(
      Math.min(originalDay, new Date(Date.UTC(source.getUTCFullYear(), month + 1, 0)).getUTCDate()),
    );
  }
  return source.toISOString().slice(0, 10);
}

export function dueOccurrences(
  startDate: string,
  frequency: RecurringFrequency,
  interval: number,
  today: string,
) {
  let next = startDate.slice(0, 10);
  let count = 0;
  while (next <= today && count < 120) {
    count += 1;
    next = nextRecurringDate(next, frequency, interval);
  }
  return { count, nextDate: next };
}

export function monthlyRecurringAmount(
  amount: number,
  frequency: RecurringFrequency,
  interval = 1,
) {
  const value = Math.max(0, Number.isFinite(amount) ? amount : 0);
  if (frequency === "weekly") return Math.round(((value * 52) / (12 * interval)) * 100) / 100;
  if (frequency === "yearly") return Math.round((value / (12 * interval)) * 100) / 100;
  return Math.round((value / interval) * 100) / 100;
}
