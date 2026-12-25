export type AssistantScope = "work" | "customers" | "finance" | "debt" | "equipment" | "attendance";

export const normalizeCommand = (value: string) => value.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("ı", "i").trim();

const terms: Record<AssistantScope, string[]> = {
  work: ["is", "yevmiye", "calisma"],
  customers: ["musteri", "cari", "tahsilat"],
  finance: ["gider", "kasa", "gelir", "finans", "harcama", "rapor"],
  debt: ["borc", "taksit", "alacak", "bakiye"],
  equipment: ["makine", "ekipman", "bakim"],
  attendance: ["puantaj", "randevu", "takvim"],
};

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

export function classifyCommand(input: string): AssistantScope {
  const normalized = normalizeCommand(input);
  if (/yeni is|is kaydi olustur|is ekle|randevu.*checklist|checklist.*malzeme|benzer.*(?:fiyat|teklif)|(?:fiyat|teklif).*tahmin/.test(normalized)) return "work";
  if (/bos takvim|bos saat/.test(normalized)) return "attendance";
  if (/ariza risk|bakim riski/.test(normalized)) return "equipment";
  if (/nakit akis|stres testi|mukerrer.*gider/.test(normalized)) return "finance";
  if (/is oncelik|is suresi|bakim periyodu|malzeme listesi|notlarda ara/.test(normalized)) return "work";
  const words = normalized.match(/[a-z]+/g) ?? [];
  let best: AssistantScope = "work";
  let bestScore = 0;
  for (const [scope, keywords] of Object.entries(terms) as [AssistantScope, string[]][]) {
    let score = 0;
    for (const word of words) {
      let match = 0;
      for (const term of keywords) {
        if (word === term) match = Math.max(match, 4);
        else if (term.length >= 3 && word.startsWith(term)) match = Math.max(match, 3);
        else if (term.length >= 5 && Math.abs(word.length - term.length) <= 1 && distance(word, term) <= 1) match = Math.max(match, 2);
      }
      score += match;
    }
    if (score > bestScore) { best = scope; bestScore = score; }
  }
  return best;
}

export function completionReport(note: string) {
  const clean = note.trim().replace(/^(?:tamamlama raporu|[iİıI]ş raporu|rapor oluştur)\s*[:,-]?\s*/i, "");
  const sentences = clean.replace(/([.!?])\s+|\n+/g, "$1\n").split(/\n+/).map((part) => part.trim()).filter(Boolean);
  return {
    completed: sentences.filter((part) => /tamamlandı|yapıldı|bitti|değiştirildi|kontrol edildi/i.test(part)),
    followUp: sentences.filter((part) => /bekliyor|gerekli|eksik|yarın|sonra/i.test(part)),
    notes: sentences,
  };
}

export function similarJobEstimate(title: string, rows: { status: unknown; title: unknown; price: unknown }[]) {
  const words = (text: string) => new Set((normalizeCommand(text).match(/[a-z]{4,}/g) ?? []).filter((word) => !["fiyat", "tahmin", "teklif", "aralik", "hesapla", "benzer", "isler"].includes(word)));
  const target = words(title);
  if (!target.size) return null;
  const prices = rows.flatMap((row) => {
    if (row.status !== "Tamamlandı") return [];
    const candidate = words(String(row.title ?? ""));
    const shared = [...target].filter((word) => candidate.has(word)).length;
    const price = Number(row.price);
    return shared > 0 && shared / target.size >= .5 && Number.isFinite(price) && price > 0 ? [price] : [];
  }).sort((a, b) => a - b);
  if (prices.length < 3) return null;
  return { count: prices.length, low: prices[Math.floor((prices.length - 1) * .25)]!, high: prices[Math.ceil((prices.length - 1) * .75)]! };
}

export type AssistantEntryDraft = {
  kind: "expense" | "payment";
  amount: number;
  date: string;
  category: "yakit" | "yemek" | "hirdavat" | "vergi" | "diger";
  customerId: string;
  matches: string[];
  description: string;
};

export function parseAssistantEntry(
  message: string,
  customers: readonly { id: string; name: string }[],
  today: string,
): AssistantEntryDraft | null {
  const value = normalizeCommand(message);
  const payment = /\btahsil(?:at| ettim)\b|\bodeme aldim\b/.test(value);
  const category = /\b(yakit|benzin|mazot|motorin)\b/.test(value) ? "yakit"
    : /\b(yemek|kahvalti|lokanta)\b/.test(value) ? "yemek"
    : /\b(hirdavat|malzeme|vida)\b/.test(value) ? "hirdavat"
    : /\b(vergi|harc)\b/.test(value) ? "vergi" : "diger";
  if (/^\s*(?:bu ay|bugun ne|ne kadar|kac|hangi|en cok)\b.*\?/.test(value)) return null;
  if (!payment && !/\b(aldim|harcadim|odedim|gider(?:i| yaz| kaydet)?)\b/.test(value)) return null;
  const dated = /\b\d{4}-\d{2}-\d{2}\b/.exec(value)?.[0];
  const withoutDate = value.replace(/\b\d{4}-\d{2}-\d{2}\b/g, "");
  const amountText = /\b(\d[\d.,]*)\s*(?:₺|tl\b|lira\b)/i.exec(withoutDate)?.[1]
    ?? /\b(\d[\d.,]*)\b/.exec(withoutDate)?.[1];
  if (!amountText) return null;
  const normalizedAmount = amountText.includes(",") ? amountText.replace(/\./g, "").replace(",", ".")
    : /^(?:\d{1,3}\.)+\d{3}$/.test(amountText) ? amountText.replace(/\./g, "") : amountText;
  const amount = Number(normalizedAmount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000_000) return null;
  const yesterday = new Date(today + "T12:00:00Z");
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const date = dated && Number.isFinite(Date.parse(dated)) ? dated
    : /\bdun\b/.test(value) ? yesterday.toISOString().slice(0, 10) : today;
  const words = " " + value.replace(/[^a-z0-9 ]/g, " ") + " ";
  const exact = customers.filter((customer) => {
    const name = normalizeCommand(customer.name).trim().replace(/[^a-z0-9 ]/g, " ");
    return name.length > 1 && words.includes(" " + name + " ");
  });
  const matches = exact.length ? exact : customers.filter((customer) => {
    const first = normalizeCommand(customer.name).trim().split(/\s+/)[0] ?? "";
    return first.length > 1 && words.includes(" " + first + " ");
  });
  return {
    kind: payment ? "payment" : "expense",
    amount, date, category, description: message.slice(0, 500),
    customerId: payment && matches.length === 1 ? matches[0]?.id ?? "" : "",
    matches: matches.map((customer) => customer.id),
  };
}
