import { normalizeCommand } from "./assistant-planning";

export function summarizeNote(note: string) {
  const sentences = note.trim().replace(/([.!?])\s+|\n+/g, "$1\n").split(/\n+/).filter(Boolean);
  const counts = new Map<string, number>();
  for (const word of normalizeCommand(note).match(/[a-z]{5,}/g) ?? []) counts.set(word, (counts.get(word) ?? 0) + 1);
  const tags = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([word]) => word);
  return { summary: sentences.slice(0, 3).join(" "), tags };
}

export function checklistForWork(text: string) {
  const q = normalizeCommand(text);
  const common = ["Çalışma alanını ve çevresini kontrol et", "İşe uygun koruyucu ekipmanı doğrula", "Acil iletişim ve çıkış yolunu belirle"];
  if (/yuksekte|cati/.test(q)) common.push("Düşmeye karşı koruma planını yetkili kişiyle doğrula");
  if (/elektrik/.test(q)) common.push("Enerji izolasyonunu yetkili kişiyle doğrula");
  if (/boya|kimyasal/.test(q)) common.push("Ürün güvenlik bilgi formunu ve havalandırmayı kontrol et");
  return common;
}

export function quoteScenarios(base: number) {
  if (!Number.isFinite(base) || base <= 0) return [];
  return [{ label: "Ekonomik", price: base * .9 }, { label: "Standart", price: base }, { label: "Premium", price: base * 1.2 }];
}

export function availableSlot(start: number, end: number, duration: number, occupied: [number, number][]) {
  if (![start, end, duration].every(Number.isFinite) || duration <= 0 || end <= start) return null;
  let cursor = start;
  for (const [from, to] of [...occupied].sort((a, b) => a[0] - b[0])) {
    if (to <= cursor || from >= end) continue;
    if (from - cursor >= duration) return [cursor, cursor + duration] as const;
    cursor = Math.max(cursor, to);
  }
  return cursor + duration <= end ? [cursor, cursor + duration] as const : null;
}

export function materialDeviation(actual: number, expected: number) {
  return Number.isFinite(actual) && Number.isFinite(expected) && expected > 0 && actual >= 0 ? (actual - expected) / expected * 100 : null;
}

export function translatedTemplate(kind: "approval" | "delay" | "reminder", language: "en" | "ar") {
  const templates = {
    en: { approval: "Hello, please approve the proposed work plan. Thank you.", delay: "Hello, the work is delayed. We will share a new time shortly.", reminder: "Hello, this is a reminder about our scheduled work." },
    ar: { approval: "مرحباً، يرجى الموافقة على خطة العمل المقترحة. شكراً لكم.", delay: "مرحباً، تأخر العمل وسنبلغكم بالموعد الجديد قريباً.", reminder: "مرحباً، نود تذكيركم بالعمل المقرر." },
  };
  return templates[language][kind];
}
