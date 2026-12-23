import { addDays, format, startOfWeek, parseISO } from "date-fns";
export function weekDays(day: string) {
  const date = parseISO(day);
  if (Number.isNaN(date.getTime())) return [];
  const start = startOfWeek(date, { weekStartsOn: 1 });
  return Array.from({length:7}, (_,i)=>format(addDays(start,i),"yyyy-MM-dd"));
}
export function sameLogKey(job: string, day: string) { return JSON.stringify([job,day]); }
export function weeklyLogSummary(logs: {date:string; tasks:string[]}[], days:string[]) {
  const included = logs.filter(l=>days.includes(l.date));
  return { days: new Set(included.map(l=>l.date)).size, records: included.length, tasks: included.reduce((s,l)=>s+l.tasks.length,0) };
}
export const splitLines = (text:string) => text.split("\n").map(s=>s.trim()).filter(Boolean);
