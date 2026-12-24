export const TEMPLATE_VARS = [
  "Müşteri Adı",
  "Tarih",
  "İş Türü",
  "İş Detayı",
  "Avans Tutarı",
  "Malzeme Tutarı",
  "İşçilik Tutarı",
  "Toplam Tutar",
  "Kalan Tutar",
  "Ödenen Tutar",
  "Süre",
] as const;

export const DEFAULT_TEMPLATES: { title: string; body: string }[] = [
  { title: "Randevu Onayı", body: "Merhaba [Müşteri Adı], [Tarih] tarihli [İş Türü] işiniz planlanmıştır." },
  { title: "Yoldayım", body: "Merhaba [Müşteri Adı], adresinize doğru yola çıktım." },
  { title: "Malzeme Avansı", body: "[İş Türü] işine ait malzeme tedariği için [Avans Tutarı] TL ön ödeme rica olunur." },
  {
    title: "İş Sonu Özeti",
    body: "Yapılan İş: [İş Detayı]. Malzeme: [Malzeme Tutarı] TL. İşçilik: [İşçilik Tutarı] TL. Toplam Tutar: [Toplam Tutar] TL. Hayırlı olsun.",
  },
  {
    title: "Tahsilat Hatırlatma (Nazik)",
    body: "Merhaba [Müşteri Adı], [Tarih] tarihli işlemimizden [Kalan Tutar] TL bakiyeniz bulunmaktadır. Müsait olduğunuzda ödemenizi rica ederim.",
  },
  {
    title: "Tahsilat Hatırlatma (Standart)",
    body: "Sayın [Müşteri Adı], [Tarih] tarihli işlemimizden [Kalan Tutar] TL bakiyeniz bulunmaktadır. Ödemenizi bekliyoruz.",
  },
  {
    title: "Parçalı Ödeme Teşekkürü",
    body: "Yaptığınız [Ödenen Tutar] TL ödeme işlenmiştir. Kalan bakiye: [Kalan Tutar] TL. Teşekkürler.",
  },
  {
    title: "Bakım Zamanı Geldi",
    body: "Merhaba [Müşteri Adı], en son yaptığımız [İş Türü] üzerinden [Süre] geçti. Verimlilik için yeni bakım zamanı gelmiştir.",
  },
  { title: "Bayram Kutlaması", body: "Merhaba [Müşteri Adı], bayramınızı en içten dileklerimle kutlar, sağlıklı günler dilerim." },
  { title: "Yeni Yıl Kutlaması", body: "Merhaba [Müşteri Adı], yeni yılınız kutlu olsun. Sağlık ve bereket dolu bir yıl dilerim." },
];

const MAX_MESSAGE_LENGTH = 4_000;

/** Replaces [Var] placeholders. Unknown/empty variables are left as-is so the user notices. */
export function fillTemplate(body: string, vars: Partial<Record<string, string>>) {
  return body.slice(0, MAX_MESSAGE_LENGTH).replace(/\[([^\]]+)\]/g, (m, key: string) => {
    const v = vars[key.trim()];
    return v !== undefined && v !== "" ? v : m;
  }).slice(0, MAX_MESSAGE_LENGTH);
}

export function normalizePhone(phone: string) {
  let p = phone.replace(/\D/g, "");
  if (p.startsWith("0")) p = "90" + p.slice(1);
  else if (p.length === 10) p = "90" + p;
  return p;
}

export function whatsappLink(phone: string, text: string) {
  return `https://wa.me/${normalizePhone(phone).slice(0, 15)}?text=${encodeURIComponent(text.slice(0, MAX_MESSAGE_LENGTH))}`;
}

/** Reuse one named WhatsApp window instead of opening a new tab on every tap. */
export function openWhatsApp(phone: string, text: string) {
  const url = whatsappLink(phone, text);
  const whatsappWindow = window.open("about:blank", "saha-whatsapp");
  if (!whatsappWindow) {
    // Popup blocking should never make the send action silently fail.
    window.location.assign(url);
    return;
  }
  whatsappWindow.opener = null;
  whatsappWindow.location.replace(url);
}

export function smsLink(phone: string, text: string) {
  return `sms:+${normalizePhone(phone).slice(0, 15)}?body=${encodeURIComponent(text.slice(0, MAX_MESSAGE_LENGTH))}`;
}

export function smsMetrics(text: string) {
  const basic = new Set(Array.from("@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"));
  const extended = new Set(Array.from("^{}\\[~]|€\u0060"));
  const chars = Array.from(text);
  const gsm = chars.every((char) => basic.has(char) || extended.has(char));
  const units = gsm ? chars.reduce((sum, char) => sum + (extended.has(char) ? 2 : 1), 0) : text.length;
  const single = gsm ? 160 : 70;
  return { characters: chars.length, segments: units === 0 ? 0 : units <= single ? 1 : Math.ceil(units / (gsm ? 153 : 67)), encoding: gsm ? "GSM-7" : "Unicode" };
}

export function smsAscii(text: string) {
  return text.replace(/ı/g, "i").replace(/İ/g, "I").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
