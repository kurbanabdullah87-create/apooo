import { normalizeCommand } from "./assistant-planning";

export function complaintFlags(text: string) {
  const q = normalizeCommand(text);
  return [ [/gecik|bekliyor/, "Gecikme"], [/sikayet|memnun degil/, "Şikâyet"], [/iade|iptal/, "İade veya iptal"], [/hasar|kirik/, "Hasar"] ]
    .filter(([pattern]) => (pattern as RegExp).test(q)).map(([, label]) => String(label));
}

export function repeatedLocations(rows: { address?: unknown; equipment_id?: unknown; title?: unknown }[]) {
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = normalizeCommand(`${row.address ?? ""}|${row.equipment_id ?? ""}`);
    if (key === "|") continue;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

export function taskLines(text: string) {
  return text.split(/\n|;|\.(?:\s+|$)/).map((line) => line.trim().replace(/^[-•\d)]+\s*/, "")).filter(Boolean).map((title) => ({
    title, date: title.match(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[./]\d{1,2}[./]\d{4}\b/)?.[0] ?? null,
  }));
}

export function warrantyFields(text: string) {
  return { dates: text.match(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[./]\d{1,2}[./]\d{4}\b/g) ?? [],
    coverage: text.split(/[.\n]/).filter((line) => /kapsam|garanti|parca|iscilik/.test(normalizeCommand(line))).map((line) => line.trim()).filter(Boolean) };
}

export function repairDecision(repair: number, replacement: number, annualSaving: number) {
  if (![repair, replacement, annualSaving].every(Number.isFinite) || repair < 0 || replacement <= 0 || annualSaving <= 0) return null;
  return Math.max(0, replacement - repair) / annualSaving;
}

export function similarNames(names: string[]) {
  const seen = new Map<string, string[]>();
  for (const name of names) {
    const key = normalizeCommand(name).replace(/[^a-z0-9]/g, "");
    if (key) seen.set(key, [...(seen.get(key) ?? []), name]);
  }
  return [...seen.values()].filter((group) => group.length > 1);
}

export function notificationTime(now: Date, quietStart: number, quietEnd: number, busy: boolean) {
  if (![quietStart, quietEnd].every((n) => Number.isInteger(n) && n >= 0 && n < 24)) return null;
  const result = new Date(now);
  if (busy) result.setMinutes(result.getMinutes() + 30);
  const hour = result.getHours();
  const quiet = quietStart < quietEnd ? hour >= quietStart && hour < quietEnd : hour >= quietStart || hour < quietEnd;
  if (quiet) { if (quietStart > quietEnd && hour >= quietStart) result.setDate(result.getDate() + 1); result.setHours(quietEnd, 0, 0, 0); }
  return result;
}

export function seasonalCounts(rows: { date?: unknown; status?: unknown }[]) {
  const months = Array<number>(12).fill(0);
  for (const row of rows) {
    const match = String(row.date ?? "").match(/^\d{4}-(\d{2})-\d{2}/);
    const month = Number(match?.[1]);
    if (month >= 1 && month <= 12 && row.status !== "İptal") months[month - 1] = months[month - 1]! + 1;
  }
  return months;
}

export function costImpact(quantity: number, unit: number, increase: number) {
  if (![quantity, unit, increase].every(Number.isFinite) || quantity < 0 || unit < 0 || increase < -100) return null;
  const before = quantity * unit;
  return { before, after: before * (1 + increase / 100), difference: before * increase / 100 };
}

export function symptomChecklist(text: string) {
  const q = normalizeCommand(text);
  const checks = ["Belirtiyi ve ne zaman başladığını kaydedin", "Cihazın kullanım kılavuzundaki uyarıları kontrol edin", "Gerekirse yetkili servise başvurun"];
  if (/gurultu|titresim/.test(q)) checks.unshift("Olağandışı ses veya titreşimin zamanını kaydedin");
  if (/isinma|sicak/.test(q)) checks.unshift("Aşırı ısınma belirtisinde kullanımı durdurup yetkiliye bildirin");
  return checks;
}
