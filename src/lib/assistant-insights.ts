import { normalizeCommand } from "./assistant-planning";

type Entry = { title?: unknown; status?: unknown; date?: unknown; price?: unknown; planned_hours?: unknown; actual_hours?: unknown; notes?: unknown; customer_id?: unknown };
type Expense = { amount: number; occurred_on: string };

export function duplicateAmounts(rows: Expense[]) {
  const counts = new Map<string, { amount: number; date: string; count: number }>();
  for (const row of rows) {
    if (!Number.isFinite(row.amount) || row.amount <= 0) continue;
    const key = `${row.occurred_on}:${row.amount.toFixed(2)}`;
    const current = counts.get(key) ?? { amount: row.amount, date: row.occurred_on, count: 0 };
    current.count++;
    counts.set(key, current);
  }
  return [...counts.values()].filter((row) => row.count > 1).sort((a, b) => b.count - a.count);
}

export function priorityJobs(rows: Entry[], today: string) {
  return rows.filter((row) => !["Tamamlandı", "İptal"].includes(String(row.status))).map((row) => {
    const date = String(row.date ?? "").slice(0, 10);
    const overdue = date && date < today ? 2 : date === today ? 1 : 0;
    const value = Math.max(0, Number(row.price) || 0);
    return { row, score: overdue, value, date };
  }).sort((a, b) => b.score - a.score || b.value - a.value || (a.date || "9999").localeCompare(b.date || "9999"));
}

export function searchNotes(query: string, rows: Entry[]) {
  const ignored = new Set(["ara", "notlar", "notlari", "gecmis", "goster", "bul", "isler"]);
  const words = [...new Set(normalizeCommand(query).match(/[a-z]{3,}/g) ?? [])].filter((word) => !ignored.has(word));
  return rows.map((row) => {
    const content = normalizeCommand(`${row.title ?? ""} ${row.notes ?? ""}`);
    return { row, score: words.filter((word) => content.includes(word)).length };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 5).map((item) => item.row);
}

export function messageDraft(kind: "approval" | "delay" | "reminder", name: string) {
  const greeting = name.trim() ? `Merhaba ${name.trim()},` : "Merhaba,";
  const body = { approval: "paylaştığımız iş planını onaylamanızı rica ederiz.", delay: "iş planında bir gecikme yaşanacak. Yeni zamanı sizinle paylaşacağız.", reminder: "planlanan işimiz için kısa bir hatırlatma iletmek istedik." };
  return `${greeting} ${body[kind]} İyi günler dileriz.`;
}

export function materialSuggestions(text: string) {
  const q = normalizeCommand(text);
  const catalog: [RegExp, string[]][] = [
    [/boya|badana/, ["Boya", "Rulo", "Fırça", "Maskeleme bandı"]],
    [/tesisat|musluk|boru/, ["Uygun bağlantı parçaları", "Conta", "Sızdırmazlık malzemesi"]],
    [/bahce|cim|bicle/, ["Atık toplama çuvalı", "Uygun bakım sarfları"]],
    [/fayans|seramik/, ["Seramik", "Uygun yapıştırıcı", "Derz dolgusu"]],
  ];
  return [...new Set(catalog.filter(([pattern]) => pattern.test(q)).flatMap(([, items]) => items))];
}

export function historyEstimate(rows: Entry[], now = new Date()) {
  const completed = rows.filter((row) => row.status === "Tamamlandı");
  const hours = completed.map((row) => Number(row.actual_hours ?? row.planned_hours)).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  const dates = completed.map((row) => Date.parse(String(row.date ?? ""))).filter(Number.isFinite).sort((a, b) => a - b);
  const gaps = dates.slice(1).map((date, i) => Math.round((date - dates[i]!) / 86400000)).filter((n) => n > 0);
  const median = (values: number[]) => values.length ? values[Math.floor(values.length / 2)]! : null;
  const interval = median(gaps.sort((a, b) => a - b));
  return { hours: median(hours), interval, nextDate: interval && dates.length ? new Date(Math.max(now.getTime(), dates.at(-1)! + interval * 86400000)).toISOString().slice(0, 10) : null, samples: completed.length };
}

export function contractGaps(text: string) {
  const q = normalizeCommand(text);
  return [["Fiyat", /fiyat|bedel|ucret|tl|₺/], ["Süre", /sure|gun|hafta|ay|tarih/], ["Kapsam", /kapsam|is tanimi|yapilacak/]]
    .filter(([, pattern]) => !(pattern as RegExp).test(q)).map(([label]) => String(label));
}

export function cashStress(income: number, expenses: number, drop: number) {
  const adjusted = income * (1 - Math.min(100, Math.max(0, drop)) / 100);
  return { income: adjusted, net: adjusted - expenses };
}
