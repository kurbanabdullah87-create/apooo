import type { jsPDF } from "jspdf";
import { drawPdfTable, finishPdfTables, setPdfFont } from "./pdf-table";
import type { Tx } from "./finance";

type PdfText = (value: string) => string;
type PdfBusiness = { name: string; phone?: string | null; address?: string | null; taxNo?: string | null; logo?: string | null | undefined };
type StatementCustomer = { name: string; phone?: string | null; address?: string | null };

export function drawSummaryCards(doc: jsPDF, y: number, cards: readonly { label: string; value: string }[], text: PdfText) {
  const width = doc.internal.pageSize.getWidth() - 28;
  const gap = 3, count = Math.min(cards.length, 4);
  if (!count) return y;
  const size = (width - gap * (count - 1)) / count;
  const accents = ["#247a91", "#bd552b", "#087f78", "#102b44"];
  for (let i = 0; i < count; i++) {
    const card = cards[i]!, x = 14 + i * (size + gap);
    doc.setFillColor(i === count - 1 ? "#102b44" : "#edf3f7");
    doc.setDrawColor("#dce5eb"); doc.roundedRect(x, y, size, 22, 2, 2, "FD");
    doc.setFillColor(accents[i]!); doc.rect(x + 3, y + 3, Math.min(12, size - 6), 1.2, "F");
    setPdfFont(doc, "normal"); doc.setFontSize(8); doc.setTextColor(i === count - 1 ? "#d7e6ee" : "#52697a");
    doc.text(text(card.label), x + 3, y + 10);
    setPdfFont(doc, "bold"); doc.setFontSize(11); doc.setTextColor(i === count - 1 ? "#ffffff" : "#102b44");
    const value = text(card.value), measured = doc.getTextWidth(value);
    if (measured > size - 6) doc.setFontSize(Math.max(5, 11 * (size - 6) / measured));
    doc.text(value, x + size - 3, y + 18, { align: "right" });
  }
  return y + 28;
}

export async function loadPdfLogo(url?: string | null): Promise<string | undefined> {
  if (!url || typeof document === "undefined") return undefined;
  try {
    const response = await fetch(url);
    if (!response.ok) return undefined;
    const image = await createImageBitmap(await response.blob());
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 160 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) { image.close(); return undefined; }
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    return canvas.toDataURL("image/png");
  } catch { return undefined; }
}

export function drawDocumentHeading(doc: jsPDF, info: {
  business: PdfBusiness; title: string; number: string; date: string; period?: string | undefined;
}, text: PdfText) {
  const { business, title, number, date, period } = info;
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - 28;
  const left = business.logo ? 42 : 20;
  const available = pageWidth - 20 - left - 34;
  setPdfFont(doc, "normal");
  doc.setFontSize(10);
  const nameLines = doc.splitTextToSize(text(business.name), available) as string[];
  setPdfFont(doc, "bold");
  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize(text(title), available) as string[];
  const titleY = 22 + nameLines.length * 4.5 + 4;
  const bandHeight = Math.max(30, titleY - 14 + titleLines.length * 7 + 4);
  doc.setFillColor("#142b45");
  doc.roundedRect(14, 14, contentWidth, bandHeight, 2, 2, "F");
  for (let i = 0; i < 5; i++) {
    doc.setFillColor(["#23435e", "#28536e", "#246b82", "#25889b", "#2a9d9f"][i]!);
    doc.rect(pageWidth - 49 + i * 6, 20 + (4 - i) * 2, 3.5, 5 + i * 2, "F");
  }
  doc.setFillColor("#e58a36");
  doc.rect(14, 14 + bandHeight - 1.2, contentWidth, 1.2, "F");
  if (business.logo) {
    doc.setFillColor("#ffffff");
    doc.roundedRect(19, 19, 18, 18, 2, 2, "F");
    try { doc.addImage(business.logo, "PNG", 20, 20, 16, 16, undefined, "FAST"); } catch { /* Optional logo. */ }
  }
  setPdfFont(doc, "normal");
  doc.setFontSize(10);
  doc.setTextColor("#dce6ef");
  doc.text(nameLines, left, 22);
  setPdfFont(doc, "bold");
  doc.setFontSize(18);
  doc.setTextColor("#ffffff");
  doc.text(titleLines, left, titleY);
  let y = 14 + bandHeight + 4;
  const meta = [
    ["Belge no", number], ["Düzenlenme tarihi", date], ["Dönem", period],
    ["Telefon", business.phone], ["Adres", business.address], ["Vergi no", business.taxNo],
  ].filter((entry) => Boolean(entry[1]));
  setPdfFont(doc, "normal");
  doc.setFontSize(9);
  const entries = meta.map(([label, value]) => doc.splitTextToSize(text(label + ": " + value), contentWidth / 2 - 7) as string[]);
  for (let i = 0; i < entries.length; i += 2) {
    const pair = entries.slice(i, i + 2);
    const height = Math.max(...pair.map(lines => lines.length)) * 4.2 + 2;
    for (const [index, lines] of pair.entries()) {
      doc.setTextColor("#475569");
      doc.text(lines, 15 + index * contentWidth / 2, y + 3.5);
    }
    y += height;
  }
  doc.setDrawColor("#dce4ec");
  doc.setLineWidth(0.25);
  doc.line(14, y + 1, pageWidth - 14, y + 1);
  return y + 6;
}

export function drawCustomerStatement(doc: jsPDF, options: {
  business: PdfBusiness; customer: StatementCustomer; customerId: string; rows: readonly Tx[]; date: string;
}, text: PdfText) {
  const { business, customer, customerId, rows, date } = options;
  const sorted = [...rows].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on) || a.id.localeCompare(b.id));
  const money = (n: number) => new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const day = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split("-").reverse().join(".") : s;
  const debt = sorted.filter(r => r.kind === "debt").reduce((sum, r) => sum + Number(r.amount), 0);
  const paid = sorted.filter(r => r.kind === "payment").reduce((sum, r) => sum + Number(r.amount), 0);
  const balance = debt - paid;
  let y = drawDocumentHeading(doc, {
    business, title: "Hesap ekstresi", number: "EK-" + date.replace(/-/g, "") + "-" + customerId.slice(0, 8),
    date: day(date), period: sorted.length ? day(sorted[0]!.occurred_on) + " – " + day(sorted[sorted.length - 1]!.occurred_on) : undefined,
  }, text);
  const customerText = [customer.phone ? "Tel: " + customer.phone : "", customer.address ?? ""].filter(Boolean).join("   ·   ");
  setPdfFont(doc, "bold");
  doc.setFontSize(12);
  const customerLines = doc.splitTextToSize(text(customer.name), 160) as string[];
  setPdfFont(doc, "normal");
  doc.setFontSize(9);
  const contactLines = customerText ? doc.splitTextToSize(text(customerText), 160) as string[] : [];
  const customerHeight = 12 + customerLines.length * 5.2 + contactLines.length * 4.2 + 3;
  doc.setFillColor("#f4f6f8");
  doc.setDrawColor("#dce4ec");
  doc.roundedRect(14, y, 182, customerHeight, 2, 2, "FD");
  doc.setFillColor("#e58a36");
  doc.roundedRect(14, y + 2, 1.3, customerHeight - 4, 0.6, 0.6, "F");
  doc.setTextColor("#526579");
  doc.setFontSize(8);
  doc.text(text("MÜŞTERİ BİLGİLERİ"), 20, y + 5);
  setPdfFont(doc, "bold");
  doc.setFontSize(12);
  doc.setTextColor("#23354b");
  doc.text(customerLines, 20, y + 11);
  setPdfFont(doc, "normal");
  doc.setFontSize(9);
  doc.setTextColor("#475569");
  if (contactLines.length) doc.text(contactLines, 20, y + 12 + customerLines.length * 5.2);
  y += customerHeight + 8;
  setPdfFont(doc, "bold");
  doc.setFontSize(12);
  doc.setTextColor("#23354b");
  doc.text(text("Bakiye özeti"), 14, y);
  y += 4;
  const cards = [["Devreden", money(0)], ["Toplam borç", money(debt)], ["Tahsilat", money(paid)], ["Kalan bakiye", money(balance)]];
  const accents = ["#64748b", "#b42318", "#13704a", "#e58a36"];
  for (const [index, card] of cards.entries()) {
    const x = 14 + index * 46.5;
    doc.setFillColor(index === 3 ? "#23354b" : "#f4f6f8");
    doc.setDrawColor("#dce4ec");
    doc.roundedRect(x, y, 42.5, 22, 1.8, 1.8, "FD");
    doc.setFillColor(accents[index]!);
    doc.roundedRect(x + 3, y + 2.5, 9, 1.2, 0.5, 0.5, "F");
    setPdfFont(doc, "normal");
    doc.setTextColor(index === 3 ? "#dce6ef" : "#475569");
    doc.setFontSize(8);
    doc.text(text(card[0]!), x + 3, y + 9);
    setPdfFont(doc, "bold");
    doc.setTextColor(index === 3 ? "#ffffff" : index === 1 ? "#b42318" : index === 2 ? "#13704a" : "#23354b");
    doc.setFontSize(12);
    const value = text(card[1]!);
    const size = doc.getTextWidth(value);
    if (size > 36.5) doc.setFontSize(Math.max(5, 12 * 36.5 / size));
    doc.text(value, x + 39.5, y + 17, { align: "right" });
  }
  y += 28;
  if (debt > 0) {
    const progress = Math.min(1, Math.max(0, paid / debt));
    setPdfFont(doc, "normal");
    doc.setFontSize(9);
    doc.setTextColor("#334155");
    doc.text(text("Tahsilat ilerlemesi"), 14, y);
    setPdfFont(doc, "bold");
    doc.text(text("%" + Math.round(progress * 100)), 196, y, { align: "right" });
    doc.setFillColor("#e2e8f0"); doc.roundedRect(14, y + 2, 182, 3.5, 1.5, 1.5, "F");
    if (progress > 0) { doc.setFillColor("#13704a"); doc.roundedRect(14, y + 2, 182 * progress, 3.5, Math.min(1.5, 91 * progress), 1.5, "F"); }
    y += 12;
  }
  setPdfFont(doc, "bold");
  doc.setFontSize(12);
  doc.setTextColor("#23354b");
  doc.text(text("Hareket dökümü"), 14, y);
  setPdfFont(doc, "normal");
  doc.setFontSize(9);
  doc.setTextColor("#64748b");
  doc.text(text(sorted.length + " kayıt"), 196, y, { align: "right" });
  y += 5;  let running = 0;
  const ledger: (string | number)[][] = sorted.map(row => {
    const amount = Number(row.amount);
    running = Math.round((running + (row.kind === "debt" ? amount : -amount)) * 100) / 100;
    return [day(row.occurred_on), row.description || row.method || "—", row.kind === "debt" ? amount : "",
      row.kind === "payment" ? amount : "", running];
  });
  ledger.push(["", "Genel toplam / kalan", debt, paid, balance]);
  drawPdfTable(doc, { x: 14, y: y + 2, text, rows: ledger, professional: true, totalRows: 1, columns: [
    { header: "Tarih", width: 24 }, { header: "Açıklama", width: 55 },
    { header: "Borç", width: 34, align: "right" }, { header: "Alacak", width: 34, align: "right" },
    { header: "Yürüyen bakiye", width: 35, align: "right" },
  ],
  });
  finishPdfTables(doc, text, [business.name, business.phone, business.address].filter(Boolean).join(" · "));
}
