import { advancedTools } from "./advanced";
export type Values = Record<string, string>;
export type Tool = {
  id: number;
  name: string;
  en: string;
  fields: string[];
  unit: string;
  calc?: (n: number[]) => number;
  max?: number;
};
function tool(
  id: number,
  name: string,
  en: string,
  fields: string,
  unit = "",
  calc?: Tool["calc"],
): Tool {
  return { id, name, en, fields: fields.split("|"), unit, ...(calc ? { calc } : {}) };
}
// A leading # denotes a quantity, % a percentage, @ a date and ? a checkbox.
export const tools = [
  ...advancedTools,
  tool(
    1,
    "İSG saha kontrolü",
    "Site checklist",
    "?Alan kontrol edildi/Area checked|?Ekipman kontrol edildi/Equipment checked|?Riskler değerlendirildi/Risks reviewed|Riskler ve önlemler/Risks and precautions|Katılımcılar/Participants",
  ),
  tool(
    2,
    "Kesim planı",
    "Cutting plan",
    "#Stok boyu mm/Stock length mm|#Testere payı mm/Kerf mm|Parçalar mm/Parts in mm",
  ),
  tool(3, "Dijital kartvizit", "Business card", "Meslek/Trade|Telefon/Phone|Adres/Address"),
  tool(
    4,
    "Araç ve yakıt",
    "Vehicles and fuel",
    "#Mesafe km/Distance km|#Litre/Litres|#Harcama TL/Cost TRY|@Muayene/Inspection|@Sigorta/Insurance",
    "₺/km",
    ([km, , cost]) => cost! / km!,
  ),
  tool(
    5,
    "Hedef kumbarası",
    "Savings goal",
    "#Hedef/Goal|#Tahsilat/Collected|%Ayrılacak pay/Allocation",
    "₺",
    ([, x, p]) => (x! * p!) / 100,
  ),
  tool(7, "Belge cüzdanı", "Documents", "Belge türü/Document type|@Geçerlilik/Expiry"),
  tool(
    8,
    "Vergi ve SGK takvimi",
    "Tax calendar",
    "Tür/Type|@Vade/Due date|#Matrah/Base|%Tahmini pay/Estimated share",
    "₺",
    ([x, p]) => (x! * p!) / 100,
  ),
  tool(9, "Fotoğraf ölçü ve çizim", "Photo annotation", "Açıklama/Description"),
  tool(10, "Önce ve sonra", "Before and after", "İş/Job"),
  tool(11, "Memnuniyet anketi", "Satisfaction survey", "#Puan 1–5/Rating 1–5|Görüş/Feedback"),
  tool(12, "Ekip panosu", "Team board", "Duyuru/Message|Konu/Topic"),
  tool(
    13,
    "İş kârlılığı",
    "Job profit",
    "#Gelir/Revenue|#Gider/Expenses|#İşçilik/Labour",
    "₺",
    ([x, e, l]) => x! - e! - l!,
  ),
  tool(
    14,
    "Hizmet kataloğu",
    "Service catalogue",
    "Birim/Unit|#Birim fiyat/Unit price|#Miktar/Quantity",
    "₺",
    ([x, q]) => x! * q!,
  ),
  tool(
    15,
    "Çek ve senet",
    "Notes and cheques",
    "Tür/Type|#Tutar/Amount|@Vade/Due date|Durum/Status",
  ),
  tool(16, "Alacak hatırlatması", "Payment reminder", "Telefon/Phone|#Tutar/Amount|@Vade/Due date"),
  tool(
    17,
    "Taşeron hakedişi",
    "Subcontractor earnings",
    "İş/Job|#Gün/Days|#Günlük ücret/Daily rate|#Prim/Bonus|#Avans/Advance",
    "₺",
    ([d, r, b, a]) => d! * r! + b! - a!,
  ),
  tool(
    18,
    "İlerleme ödemesi",
    "Progress payment",
    "#Sözleşme/Contract|%Tamamlanan/Complete|#Ödenen/Paid",
    "₺",
    ([x, p, a]) => (x! * p!) / 100 - a!,
  ),
  tool(
    19,
    "Hava kaybı",
    "Weather delay",
    "Hava/Weather|#Planlanan gün/Planned days|#Kayıp gün/Lost days",
    "gün/days",
    ([x, y]) => x! + y!,
  ),
  tool(
    20,
    "Nakit takvimi",
    "Cash calendar",
    "#Giriş/Incoming|#Çıkış/Outgoing",
    "₺",
    ([x, y]) => x! - y!,
  ),
  tool(
    22,
    "Keşif ve teklif",
    "Site survey",
    "#En m/Width m|#Boy m/Length m|#Birim fiyat/Unit price|Kapsam/Scope",
    "₺",
    ([w, h, p]) => w! * h! * p!,
  ),
  tool(
    23,
    "Teslim tutanağı",
    "Handover",
    "Müşteri/Customer|Seri numarası/Serial number|Teslim edilenler/Delivered items|@Garanti sonu/Warranty end",
  ),
  tool(24, "Müşteri kaynakları", "Referrals", "Kaynak/Source|Yönlendiren/Referrer"),
  tool(25, "Özel günler", "Occasions", "Telefon/Phone|@Hatırlatma/Reminder|Mesaj/Message"),
  tool(
    26,
    "Hurda satışı",
    "Scrap sale",
    "Malzeme/Material|#Ağırlık kg/Weight kg|#TL kg/TRY per kg",
    "₺",
    ([x, p]) => x! * p!,
  ),
  tool(
    27,
    "Ekip performansı",
    "Team performance",
    "#Atanan/Assigned|#Tamamlanan/Completed",
    "%",
    ([x, y]) => (100 * y!) / x!,
  ),
  tool(
    28,
    "Brüt ücret simülasyonu",
    "Gross pay simulator",
    "#Brüt/Gross|%Kesinti/Deductions|#Ek ödeme/Extra",
    "₺",
    ([x, p, b]) => x! * (1 - p! / 100) + b!,
  ),
  tool(
    29,
    "İzin bakiyesi",
    "Leave balance",
    "#Hak/Entitlement|#Devreden/Carry over|#Kullanılan/Used",
    "gün/days",
    ([x, y, z]) => x! + y! - z!,
  ),
  tool(30, "Renk yakalama", "Colour picker", "Yüzey/Surface"),
  tool(31, "Fotoğraftan ölçüm", "Photo ruler", "Nesne/Object"),
  tool(34, "Mekân krokisi", "Floor sketch", "Yer/Site"),
  tool(
    32,
    "Sayaç tüketimi",
    "Meter usage",
    "Birim/Unit|#Önceki/Previous|#Yeni/Current",
    "Δ",
    ([x, y]) => y! - x!,
  ),
  tool(
    36,
    "Günlük durum",
    "Daily check-in",
    "Ruh hâli/Mood|#Yorgunluk 1–5/Fatigue 1–5|#Mola aralığı dk/Break minutes",
  ),
  tool(
    38,
    "İş devir panosu",
    "Job handoff",
    "Görev/Assignment|Devralan/Recipient|Durum/Status|@Teslim/Deadline",
  ),
  tool(
    39,
    "Bölge rehberi",
    "Trade directory",
    "Meslek/Trade|Mahalle/District|Telefon/Phone|#Puan 1–5/Rating 1–5",
  ),
  tool(
    40,
    "Fiyat güncelleme",
    "Price adjustment",
    "#Eski fiyat/Previous price|%Artış/Increase",
    "₺",
    ([x, p]) => x! * (1 + p! / 100),
  ),
  tool(
    41,
    "Bakım sözleşmesi",
    "Service agreement",
    "Cihaz/Device|#Periyot ay/Interval months|@Sözleşme sonu/Contract end",
  ),
  tool(
    43,
    "Birikim varlıkları",
    "Assets",
    "Tür/Type|#Gram veya adet/Quantity|#Birim maliyet/Unit cost|#Güncel fiyat/Current price",
    "₺",
    ([q, , p]) => q! * p!,
  ),
  tool(44, "QR etiket", "QR label", "Etiket kodu/Label code"),
  tool(
    45,
    "Teknik notlar",
    "Technical notes",
    "Etiket/Tag|Formül veya şartname/Specification or formula",
  ),
  tool(46, "Sesli günlük", "Voice diary", "Günlük/Diary"),
  tool(47, "Acil kişi", "Emergency contact", "Telefon/Phone"),
  tool(
    51,
    "Ekipman emanet",
    "Equipment loans",
    "Teslim alan/Borrower|@Dönüş/Return|#Depozito/Deposit|Hasar/Damage|?İade edildi/Returned",
  ),
  tool(
    52,
    "Muadil parçalar",
    "Equivalent parts",
    "Parça kodu/Part number|Muadil/Alternative|Kaynak/Source",
  ),
];
export function result(tool: Tool, values: Values) {
  const nums = tool.fields.filter((k) => /^[#%]/.test(k));
  if (
    nums.some(
      (k) =>
        !values[k]?.trim() ||
        !Number.isFinite(Number(values[k])) ||
        Number(values[k]) < 0 ||
        (k.startsWith("%") && tool.id !== 40 && Number(values[k]) > 100),
    )
  )
    return null;
  const n = nums.map((k) => Number(values[k]));
  if (
    ([11, 36, 39].includes(tool.id) && (!Number.isInteger(n[0]) || n[0]! < 1 || n[0]! > 5)) ||
    (tool.id === 27 && n[1]! > n[0]!) ||
    (tool.id === 32 && n[1]! < n[0]!) ||
    (tool.id === 41 && (!Number.isInteger(n[0]) || !n[0] || n[0] > 24))
  )
    return null;
  if (tool.id === 61 && (!Number.isInteger(n[1]) || n[1]! < 1 || n[2]! > n[0]!)) return null;
  if (tool.id === 94 && n[2]! > n[1]!) return null;
  const value = tool.calc?.(n) ?? 0;
  return Number.isFinite(value * 100) ? Math.round(value * 100) / 100 : null;
}
export function cuts(length: number, kerf: number, raw: string) {
  const parts = raw
    .trim()
    .split(/[;,\s]+/)
    .map(Number);
  if (
    parts.length > 500 ||
    !(length > 0) ||
    !(kerf >= 0) ||
    !Number.isFinite(length + kerf) ||
    parts.some((x) => !Number.isFinite(x) || x <= 0 || x > length)
  )
    return [];
  const bins: { parts: number[]; left: number }[] = [];
  for (const part of parts.sort((a, b) => b - a)) {
    const bin = bins.filter((b) => b.left >= part + kerf).sort((a, b) => a.left - b.left)[0];
    if (bin) {
      bin.parts.push(part);
      bin.left -= part + kerf;
    } else bins.push({ parts: [part], left: length - part });
  }
  return bins;
}
export function groupTotals(rows: { key: string; value: number }[]) {
  const map = new Map<string, number>();
  for (const { key, value } of rows) map.set(key, (map.get(key) ?? 0) + value);
  return [...map].sort(([a], [b]) => a.localeCompare(b));
}
