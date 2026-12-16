import type { BankDirection } from "@/lib/bank";
import { isPositiveAmount, isValidTurkishIban, sanitizeText } from "@/lib/security/appGuard";

const MAX_STATEMENT_BYTES = 5 * 1024 * 1024;
const MAX_STATEMENT_ROWS = 10_000;

function validateStatementText(text: string) {
  if (new TextEncoder().encode(text).byteLength > MAX_STATEMENT_BYTES) throw new Error("Ekstre dosyası en fazla 5 MB olabilir.");
  if (text.includes("\0") || text.split(/\r\n|\r|\n/).length > MAX_STATEMENT_ROWS + 1) throw new Error("Ekstre biçimi veya satır sayısı desteklenmiyor.");
}

export interface ImportedBankMovement {
  direction: BankDirection;
  amount: number;
  date: string;
  counterparty: string;
  description: string;
  reference?: string;
  balance_after?: number;
  counterparty_iban?: string;
  transaction_reason?: string;
  bank_name?: string;
  transaction_type?: string;
  channel?: string;
  location?: string;
  fee_amount?: number;
  currency?: string;
  value_date?: string;
  source_fields?: Record<string, string>;
  source_document_name?: string;
  raw_source_snippet?: string;
}

const normalize = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toLocaleLowerCase("tr-TR").replace(/[^a-z0-9]+/g, " ").trim();

function parseAmount(value: string): number | null {
  let raw = value.replace(/[₺\s]/g, "").replace(/TRY|TL/gi, "").replace(/[()]/g, (m) => m === "(" ? "-" : "");
  if (!raw || !/[\d]/.test(raw)) return null;
  if (raw.includes(",")) raw = raw.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(raw)) raw = raw.replace(/\./g, "");
  const amount = Number(raw);
  return Number.isFinite(amount) ? amount : null;
}

function parseDate(date: string, time = ""): string | null {
  let raw = date.trim();
  if (!time) {
    const combined = /^(.*?)[ T](\d{1,2}:\d{2}(?::\d{2})?)$/.exec(raw);
    if (combined) { raw = (combined[1] ?? raw).trim(); time = combined[2] ?? time; }
  }
  let year: number, month: number, day: number;
  let match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(raw);
  if (match) {
    const parts = match.map(Number);
    year = parts[1] ?? 0; month = parts[2] ?? 0; day = parts[3] ?? 0;
  }
  else {
    match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(raw);
    if (!match) return null;
    day = Number(match[1]); month = Number(match[2]); year = Number(match[3]);
    if (year < 100) year += year < 70 ? 2000 : 1900;
  }
  if (month < 1 || month > 12 || day < 1 || day > new Date(year, month, 0).getDate()) return null;
  const datePart = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const normalizedTime = time.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!normalizedTime) return datePart;
  const hour = Number(normalizedTime[1]), minute = Number(normalizedTime[2]), second = Number(normalizedTime[3] ?? 0);
  if (hour > 23 || minute > 59 || second > 59) return datePart;
  return `${datePart}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`;
}

export function extractStatementDetails(text: string) {
  const source = text.replace(/\s+/g, " ").trim();
  const normalized = normalize(source);
  const fields: Record<string, string> = {};
  const labeled: Array<[string, RegExp]> = [
    ["İşlem türü", /(?:işlem türü|işlem tipi|işlem kanalı|transaction type)\s*[:：=-]\s*([^|;]{2,100})/i],
    ["İşlem kanalı", /(?:kanal|işlem kanalı|channel)\s*[:：=-]\s*([^|;]{2,100})/i],
    ["İşyeri / alıcı unvanı", /(?:işyeri adı|üye işyeri|işyeri|merchant|firma adı)\s*[:：=-]\s*([^|;]{2,140})/i],
    ["İşlem yeri", /(?:işlem yeri|konum|lokasyon|location|şube adı)\s*[:：=-]\s*([^|;]{2,140})/i],
    ["Terminal", /(?:terminal|terminal no|terminal numarası|pos no)\s*[:：=-]\s*([\w/-]{2,80})/i],
    ["Şube", /(?:şube|şube kodu|branch)\s*[:：=-]\s*([^|;]{2,100})/i],
    ["Kart", /(?:kart no|kart numarası|kart)\s*[:：=-]?\s*((?:\*{2,}|x{2,}|\d{4})[\s-]*\d{4})/i],
    ["Provizyon", /(?:provizyon|authorization)\s*(?:no|numarası)?\s*[:：=-]\s*([\w/-]{3,80})/i],
    ["Vergi / TCKN", /(?:vergi no|vkn|tckn)\s*[:：=-]\s*(\d{10,11})/i],
    ["Karşı taraf IBAN", /(?:gönderen|alıcı|karşı taraf)?\s*iban\s*[:：=-]?\s*(TR\s?(?:\d\s?){24})/i],
    ["Valör tarihi", /(?:valör|valor|value date)\s*(?:tarihi)?\s*[:：=-]\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})/i],
    ["Döviz kuru", /(?:döviz kuru|kur|exchange rate)\s*[:：=-]\s*(\d+[,.]\d+)/i],
    ["İşlem açıklaması", /(?:açıklama|işlem açıklaması|description|not)\s*[:：=-]\s*([^|;]{2,240})/i],
  ];
  for (const [label, pattern] of labeled) {
    const value = sanitizeText(pattern.exec(source)?.[1]?.replace(/\s+/g, " ").trim());
    if (value) fields[label] = value.slice(0, 240);
    if (label === "Karşı taraf IBAN" && value && !isValidTurkishIban(value)) delete fields[label];
  }
  const typePatterns: Array<[RegExp, string]> = [
    [/\bfast\b/i, "FAST transferi"], [/\beft\b/i, "EFT"], [/\bswift\b/i, "SWIFT"],
    [/\bhavale\b/i, "Havale"], [/\b(pos|uye isyeri|kart harcamasi|kart alisverisi)\b/i, "Kart / POS işlemi"],
    [/\batm|nakit cekim|para cekme\b/i, "ATM / nakit çekim"], [/\bfatura|vergi|sgk|kamu odemesi\b/i, "Fatura / kamu ödemesi"],
    [/\biade|iptal|geri odeme\b/i, "İade / geri ödeme"], [/\bkomisyon|masraf|ucret tahsilati\b/i, "Ücret / komisyon"],
    [/\b(otomatik odeme|duzenli odeme|talimat)\b/i, "Otomatik / talimatlı ödeme"],
  ];
  const transactionType = fields["İşlem türü"] || typePatterns.find(([pattern]) => pattern.test(normalized))?.[1];
  const channelPatterns: Array<[RegExp, string]> = [
    [/mobil|mobile|cep sube/i, "Mobil bankacılık"], [/internet sube|internet bankaciligi|web sube/i, "İnternet bankacılığı"],
    [/\bsube\b|gise/i, "Şube / gişe"], [/\batm\b/i, "ATM"], [/\bpos\b|uye isyeri/i, "POS / işyeri"],
    [/telefon bankaciligi|cagri merkezi/i, "Telefon bankacılığı"], [/otomatik|talimat/i, "Otomatik işlem"],
  ];
  const channel = fields["İşlem kanalı"] || channelPatterns.find(([pattern]) => pattern.test(normalized))?.[1];
  const location = fields["İşlem yeri"] || fields["İşyeri / alıcı unvanı"] || fields["Şube"];
  const feeText = /(?:komisyon|masraf|işlem ücreti|islem ucreti)\s*[:：=-]?\s*(?:₺\s*)?([\d.,]+)\s*(?:TL|TRY|₺)?/i.exec(source)?.[1];
  const feeAmount = feeText ? parseAmount(feeText) : null;
  const currency = /\b(USD|EUR|GBP|CHF|SAR|AED|TRY|TL)\b|₺|€/i.exec(source)?.[1]?.toUpperCase() || (source.includes("€") ? "EUR" : source.includes("₺") ? "TRY" : undefined);
  const valueDateText = fields["Valör tarihi"];
  const valueDate = valueDateText ? parseDate(valueDateText) ?? undefined : undefined;
  return {
    ...(transactionType ? { transaction_type: transactionType.slice(0, 120) } : {}),
    ...(channel ? { channel: channel.slice(0, 120) } : {}),
    ...(location ? { location: location.slice(0, 160) } : {}),
    ...(feeAmount !== null && feeAmount !== undefined ? { fee_amount: Math.abs(feeAmount) } : {}),
    ...(currency ? { currency: currency === "TL" ? "TRY" : currency } : {}),
    ...(valueDate ? { value_date: valueDate } : {}),
    ...(Object.keys(fields).length ? { source_fields: fields } : {}),
  };
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let value = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && line[i + 1] === '"' && quoted) { value += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === delimiter && !quoted) { fields.push(value.trim()); value = ""; }
    else value += char;
  }
  fields.push(value.trim());
  return fields;
}

function parseCsv(text: string): ImportedBankMovement[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const firstLine = lines[0] ?? "";
  const delimiter = [";", "\t", ","].sort((a, b) => splitCsvLine(firstLine, b).length - splitCsvLine(firstLine, a).length)[0] ?? ",";
  const headers = splitCsvLine(firstLine, delimiter).map(normalize);
  const find = (...names: string[]) => headers.findIndex((header) => names.some((name) => header === name || header.includes(name)));
  const dateIndex = find("islem tarihi", "hareket tarihi", "tarih", "date");
  const timeIndex = find("islem saati", "saat", "time");
  const descriptionIndex = find("aciklama", "islem aciklamasi", "description", "detay");
  const counterpartyIndex = find("karsi taraf", "gonderen", "gonderici", "alici", "kimden", "kime", "lehdar", "unvan", "counterparty", "beneficiary", "remitter");
  const directionIndex = find("islem yonu", "yon", "direction", "debit credit");
  const amountIndex = find("tutar", "amount", "islem miktari");
  const debitIndex = find("borc", "debit", "cikan");
  const creditIndex = find("alacak", "credit", "gelen");
  const balanceIndex = find("bakiye", "balance");
  const referenceIndex = find("referans", "dekont no", "islem no", "reference", "ref no");
  const ibanIndex = find("karsi taraf iban", "gonderen iban", "alici iban", "iban", "account number");
  const reasonIndex = find("islem nedeni", "transfer nedeni", "odeme nedeni", "payment reason", "reason");
  const bankIndex = find("banka", "bank name", "financial institution");
  const transactionTypeIndex = find("islem tipi", "islem turu", "transaction type");
  const channelIndex = find("islem kanali", "channel", "kanal");
  const locationIndex = find("islem yeri", "isyeri", "merchant", "location", "konum");
  const feeIndex = find("komisyon", "islem ucreti", "masraf", "fee", "commission");
  const currencyIndex = find("para birimi", "currency", "doviz cinsi");
  const valueDateIndex = find("valor tarihi", "valör tarihi", "value date");
  if (dateIndex < 0 || (amountIndex < 0 && debitIndex < 0 && creditIndex < 0)) return [];
  const rows: ImportedBankMovement[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line, delimiter);
    const get = (i: number) => i >= 0 ? sanitizeText(cells[i] ?? "") : "";
    const date = parseDate(get(dateIndex), get(timeIndex));
    if (!date) continue;
    const debit = parseAmount(get(debitIndex));
    const credit = parseAmount(get(creditIndex));
    const signed = parseAmount(get(amountIndex));
    const rawAmount = credit && credit !== 0 ? Math.abs(credit) : debit && debit !== 0 ? -Math.abs(debit) : signed;
    if (rawAmount === null || !isPositiveAmount(Math.abs(rawAmount))) continue;
    const description = get(descriptionIndex).slice(0, 500);
    const counterparty = get(counterpartyIndex).slice(0, 120);
    const directionText = normalize(`${get(directionIndex)} ${description}`);
    const explicitlyOutgoing = /\b(giden|cikis|odeme|harcama|borc|debit|outgoing)\b/.test(directionText);
    const explicitlyIncoming = /\b(gelen|giris|tahsil|alacak|credit|incoming)\b/.test(directionText);
    const balance = parseAmount(get(balanceIndex));
    const feeAmount = parseAmount(get(feeIndex));
    const sourceFields: Record<string, string> = {};
    for (const [label, index] of [["İşlem türü", transactionTypeIndex], ["İşlem kanalı", channelIndex], ["İşlem yeri", locationIndex], ["Ücret / komisyon", feeIndex], ["Para birimi", currencyIndex], ["Valör tarihi", valueDateIndex]] as const) {
      const value = get(index).trim();
      if (value) sourceFields[label] = value.slice(0, 240);
    }
    const direction = rawAmount < 0 || (explicitlyOutgoing && !explicitlyIncoming) ? "outgoing" : "incoming";
    const candidateIban = get(ibanIndex) || /\bTR\d{24}\b/i.exec(line)?.[0] || "";
    const iban = isValidTurkishIban(candidateIban) ? candidateIban.replace(/[\s-]/g, "").toUpperCase() : "";
    const valueDate = get(valueDateIndex) ? parseDate(get(valueDateIndex)) ?? undefined : undefined;
    rows.push({ direction, amount: Math.abs(rawAmount), date, counterparty, description,
      ...(get(referenceIndex) ? { reference: get(referenceIndex).slice(0, 120) } : {}),
      ...(balance !== null ? { balance_after: balance } : {}), ...(iban ? { counterparty_iban: iban.slice(0, 64) } : {}),
      ...(get(reasonIndex) ? { transaction_reason: get(reasonIndex).slice(0, 300) } : {}),
      ...(get(bankIndex) ? { bank_name: get(bankIndex).slice(0, 120) } : {}),
      ...(get(transactionTypeIndex) ? { transaction_type: get(transactionTypeIndex).slice(0, 120) } : {}),
      ...(get(channelIndex) ? { channel: get(channelIndex).slice(0, 120) } : {}),
      ...(get(locationIndex) ? { location: get(locationIndex).slice(0, 160) } : {}),
      ...(feeAmount !== null ? { fee_amount: Math.abs(feeAmount) } : {}),
      ...(get(currencyIndex) ? { currency: get(currencyIndex).slice(0, 8).toUpperCase() } : {}),
      ...(valueDate ? { value_date: valueDate } : {}),
      ...(Object.keys(sourceFields).length ? { source_fields: sourceFields } : {}),
      raw_source_snippet: line.slice(0, 4000) });
  }
  return rows;
}

function parseOfx(text: string): ImportedBankMovement[] {
  const blocks = text.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>|<STMTTRN>[\s\S]*?(?=<STMTTRN>|<\/BANKTRANLIST>)/gi) ?? [];
  return blocks.flatMap((block) => {
    const value = (tag: string) => sanitizeText(new RegExp(`<${tag}>([^<\\r\\n]+)`, "i").exec(block)?.[1]?.trim() ?? "");
    const amount = parseAmount(value("TRNAMT"));
    const rawDate = value("DTPOSTED");
    const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2}))?/.exec(rawDate);
    if (amount === null || !isPositiveAmount(Math.abs(amount)) || !match) return [];
    const date = `${match[1]}-${match[2]}-${match[3]}${match[4] ? `T${match[4]}:${match[5]}:${match[6]}` : ""}`;
    const description = (value("NAME") || value("MEMO")).slice(0, 500);
    const fitid = value("FITID");
    const balance = parseAmount(value("LEDGERBAL"));
    return [{ direction: amount > 0 ? "incoming" as const : "outgoing" as const, amount: Math.abs(amount), date, counterparty: value("NAME").slice(0, 120), description, ...(fitid ? { reference: fitid.slice(0, 120) } : {}), ...(balance !== null ? { balance_after: balance } : {}), ...(value("MEMO") ? { transaction_reason: value("MEMO").slice(0, 300) } : {}), raw_source_snippet: block.replace(/\s+/g, " ").slice(0, 1000) }];
  });
}

function parseQif(text: string): ImportedBankMovement[] {
  return text.split(/^\^\s*$/m).flatMap((block) => {
    const field = (key: string) => sanitizeText(new RegExp(`^${key}(.+)$`, "m").exec(block)?.[1]?.trim() ?? "");
    const rawAmount = parseAmount(field("T"));
    const dateRaw = field("D");
    const date = parseDate(dateRaw.replace(/['-]/g, "/"));
    if (rawAmount === null || !isPositiveAmount(Math.abs(rawAmount)) || !date) return [];
    const reference = field("N");
    const payee = field("P");
    const memo = field("M");
    return [{ direction: rawAmount > 0 ? "incoming" as const : "outgoing" as const, amount: Math.abs(rawAmount), date, counterparty: payee.slice(0, 120), description: memo.slice(0, 500), ...(reference ? { reference: reference.slice(0, 120) } : {}), ...(memo ? { transaction_reason: memo.slice(0, 300) } : {}), raw_source_snippet: block.replace(/\s+/g, " ").slice(0, 1000) }];
  });
}

export function parseBankStatement(fileName: string, text: string): ImportedBankMovement[] {
  validateStatementText(text);
  const ext = fileName.toLocaleLowerCase("tr-TR").split(".").pop();
  if (ext === "ofx" || /<OFX[\s>]/i.test(text)) return parseOfx(text);
  if (ext === "qif" || /^!Type:/m.test(text)) return parseQif(text);
  if (["csv", "txt", "tsv"].includes(ext ?? "")) return parseCsv(text);
  return [];
}

export function isSupportedBankStatement(fileName: string) {
  return /\.(csv|txt|tsv|ofx|qif|pdf)$/i.test(fileName);
}

/** Extract selectable text from a bank statement PDF locally in the browser. */
export async function parseBankStatementFile(file: File): Promise<ImportedBankMovement[]> {
  if (file.size <= 0 || file.size > MAX_STATEMENT_BYTES) throw new Error("Ekstre dosyası 5 MB sınırını aşamaz.");
  const extension = file.name.toLocaleLowerCase("tr-TR").split(".").pop() ?? "";
  const allowedMimes: Record<string, string[]> = { csv: ["text/csv", "text/plain", "application/vnd.ms-excel"], tsv: ["text/tab-separated-values", "text/plain"], txt: ["text/plain"], ofx: ["application/x-ofx", "application/ofx", "text/plain"], qif: ["application/qif", "text/plain"], pdf: ["application/pdf"] };
  if (file.type && !allowedMimes[extension]?.includes(file.type)) throw new Error("Dosya türü ve uzantısı uyuşmuyor.");
  if (extension !== "pdf") {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    return parseBankStatement(file.name, text).map((row) => ({ ...row, source_document_name: file.name.slice(0, 180) }));
  }
  const [{ getDocument, GlobalWorkerOptions }, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), disableFontFace: true }).promise;
  if (pdf.numPages > 250) {
    await pdf.cleanup();
    throw new Error("Ekstre PDF'i 250 sayfadan uzun olamaz.");
  }
  const lines: Array<{ page: number; y: number; x: number; text: string }> = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      if (lines.length >= MAX_STATEMENT_ROWS * 10) { await pdf.cleanup(); throw new Error("Ekstre içeriği çok büyük."); }
      lines.push({ page: pageNumber, y: item.transform[5], x: item.transform[4], text: item.str.trim() });
    }
  }
  lines.sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const grouped: Array<{ page: number; y: number; parts: typeof lines }> = [];
  for (const item of lines) {
    let line = grouped[grouped.length - 1];
    if (!line || line.page !== item.page || Math.abs(line.y - item.y) > 3) { line = { page: item.page, y: item.y, parts: [] }; grouped.push(line); }
    line.parts.push(item);
  }
  const datePattern = /\b(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})(?:\s+(\d{1,2}:\d{2}(?::\d{2})?))?/;
  const moneyPattern = /(?<![\d])[-+]?\d{1,3}(?:\.\d{3})*(?:,\d{2})|[-+]?\d+(?:[,.]\d{2})(?![\d])/g;
  const outgoingWords = /\b(giden|odeme|harcama|eft cikis|fast cikis|havale cikis|borc|cekilen)\b/i;
  const incomingWords = /\b(gelen|tahsil|para giris|eft giris|fast giris|havale giris|alacak|yatirilan)\b/i;
  const rows: ImportedBankMovement[] = [];
  const transactionLines: Array<{ page: number; y: number; text: string }> = [];
  for (const group of grouped) {
    const text = group.parts.map((part) => part.text).join(" ").replace(/\s+/g, " ").trim();
    if (datePattern.test(text)) {
      if (transactionLines.length >= MAX_STATEMENT_ROWS) { await pdf.cleanup(); throw new Error("Ekstre 10.000 satır sınırını aşıyor."); }
      transactionLines.push({ page: group.page, y: group.y, text });
      continue;
    }
    const previous = transactionLines[transactionLines.length - 1];
    const normalizedText = normalize(text);
    if (previous && previous.page === group.page && previous.y - group.y <= 36 && previous.y >= group.y &&
      !/^(sayfa|page|toplam|genel toplam|bakiye devri|hesap ozeti)/.test(normalizedText)) {
      previous.text = `${previous.text} ${text}`.replace(/\s+/g, " ").trim();
    }
  }
  for (const group of transactionLines) {
    const line = group.text;
    const dateMatch = datePattern.exec(line);
    if (!dateMatch) continue;
    const date = parseDate(dateMatch[1] ?? "", dateMatch[2] ?? "");
    const amounts = [...line.matchAll(moneyPattern)].map((match) => ({ value: match[0], index: match.index ?? 0 }));
    if (!date || amounts.length === 0) continue;
    // In common bank statement tables the final numeric column is the running
    // balance; when present, the preceding decimal amount is the movement.
    const selected = amounts.length > 1 ? amounts[amounts.length - 2] : amounts[0];
    if (!selected) continue;
    const signed = parseAmount(selected.value);
    if (signed === null || !isPositiveAmount(Math.abs(signed))) continue;
    const normalizedLine = normalize(line);
    const direction = signed < 0 || outgoingWords.test(normalizedLine)
      ? "outgoing"
      : incomingWords.test(normalizedLine) ? "incoming" : null;
    if (!direction) continue;
    if (rows.length >= MAX_STATEMENT_ROWS) { await pdf.cleanup(); throw new Error("Ekstre 10.000 satır sınırını aşıyor."); }
    const sender = /(?:gönderen|gönderici|alıcı|karşı taraf|lehdar)\s*[:：-]\s*([^|;]+)/i.exec(line)?.[1]?.trim() ?? "";
    let description = line.replace(datePattern, " ");
    for (const amount of amounts) description = description.replace(amount.value, " ");
    description = sanitizeText(description.replace(/\s+/g, " ").trim()).slice(0, 500);
    const balance = amounts.length > 1 ? parseAmount(amounts[amounts.length - 1]?.value ?? "") : null;
    const iban = /\bTR\d{24}\b/i.exec(line)?.[0];
    const reference = /(?:referans|dekont|islem no)\s*[:：-]\s*([\w/-]+)/i.exec(line)?.[1];
    rows.push({ direction, amount: Math.abs(signed), date, counterparty: sender.slice(0, 120), description, ...extractStatementDetails(line), ...(balance !== null ? { balance_after: balance } : {}), ...(iban ? { counterparty_iban: iban } : {}), ...(reference ? { reference: reference.slice(0, 120) } : {}), transaction_reason: fieldsFromDescription(line, description), raw_source_snippet: line.slice(0, 4000) });
  }
  await pdf.cleanup();
  return rows.map((row) => ({ ...row, source_document_name: file.name.slice(0, 180) }));
}

function fieldsFromDescription(line: string, description: string) {
  return /(?:açıklama|işlem nedeni|ödeme nedeni|purpose)\s*[:：=-]/i.test(line)
    ? extractStatementDetails(line).source_fields?.["İşlem açıklaması"] ?? description.slice(0, 300)
    : description.slice(0, 300);
}
