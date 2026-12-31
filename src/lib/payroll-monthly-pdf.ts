import { APP_NAME } from "@/config/app";
import { monthlyPayrollTotals, type PayrollLine } from "@/lib/payroll-monthly";

let fonts: Promise<[string, string]> | undefined;
async function fontData(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("PDF yazı tipi yüklenemedi.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
function loadFonts() {
  return fonts ??= Promise.all([fontData("/fonts/DejaVuSans.ttf"), fontData("/fonts/DejaVuSans-Bold.ttf")])
    .catch(error => { fonts = undefined; throw error; });
}
export async function buildMonthlyPayrollPdf(name: string, employer: string, month: string, lines: PayrollLine[]) {
  const [{ jsPDF }, [normal, bold]] = await Promise.all([import("jspdf"), loadFonts()]);
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.addFileToVFS("normal.ttf", normal); doc.addFont("normal.ttf", "DejaVu", "normal");
  doc.addFileToVFS("bold.ttf", bold); doc.addFont("bold.ttf", "DejaVu", "bold");
  const money = (n: number, c: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: c }).format(n);
  const labels = { payroll: "Yevmiye", advance: "Avans", payment: "Ödeme" };
  const safeText = (s: string) => Array.from(String(s), (c) => c.charCodeAt(0) < 32 ? " " : c).join("");
  let y = 0;
  function heading() {
    doc.setFillColor(15, 31, 54); doc.rect(0, 0, 210, 39, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("DejaVu", "bold"); doc.setFontSize(15);
    doc.text(APP_NAME + " · Aylık yevmiye", 14, 13);
    doc.setFont("DejaVu", "normal"); doc.setFontSize(9);
    doc.text(doc.splitTextToSize(safeText(name + " · " + month), 182).slice(0, 1), 14, 23);
    doc.text(doc.splitTextToSize(safeText("İşveren: " + employer), 182).slice(0, 1), 14, 31);
    doc.setTextColor(25, 40, 60); y = 48;
  }
  function space(height: number) { if (y + height > 279) { doc.addPage(); heading(); return true; } return false; }
  function tableHead() {
    doc.setFillColor(225, 234, 240); doc.rect(14, y - 4, 182, 8, "F");
    doc.setFont("DejaVu", "bold"); doc.setFontSize(8);
    ["Tarih", "Tür", "Açıklama", "Gün", "Tutar"].forEach((t, i) => doc.text(t, [16, 43, 70, 132, 193][i]!, y + 1, { align: i === 4 ? "right" : "left" }));
    y += 8;
  }
  heading();
  doc.setFont("DejaVu", "bold"); doc.setFontSize(11); doc.text("Dönem özeti", 14, y); y += 7;
  for (const [currency, total] of monthlyPayrollTotals(lines)) {
    space(13); doc.setFont("DejaVu", "normal"); doc.setFontSize(9);
    doc.text(`Hak ediş: ${money(total.earned, currency)}  ·  Avans: ${money(total.advance, currency)}`, 14, y); y += 6;
    doc.text(`Ödenen: ${money(total.paid, currency)}  ·  Kalan: ${money(total.remaining, currency)}`, 14, y); y += 8;
  }
  y += 4; space(20); tableHead();
  lines.forEach((row, index) => {
    doc.setFont("DejaVu", "normal"); doc.setFontSize(8);
    const description = (doc.splitTextToSize(safeText(row.description || "—"), 58) as string[]).slice(0, 3);
    const height = Math.max(8, description.length * 4 + 3);
    if (space(height)) tableHead();
    if (index % 2 === 0) { doc.setFillColor(245, 248, 250); doc.rect(14, y - 4, 182, height, "F"); }
    doc.setTextColor(25, 40, 60);
    doc.text(row.date.split("-").reverse().join("."), 16, y);
    doc.text(labels[row.kind], 43, y); doc.text(description, 70, y, { lineHeightFactor: 1.25 });
    doc.text(row.kind === "payroll" ? String(row.days) : "—", 132, y);
    doc.text(money(row.amount, row.currency), 193, y, { align: "right" }); y += height;
  });
  if (!lines.length) { doc.setFontSize(9); doc.text("Bu dönem için kayıt yok.", 16, y); }
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page); doc.setFont("DejaVu", "normal"); doc.setFontSize(7); doc.setTextColor(90, 105, 120);
    doc.line(14, 284, 196, 284); doc.text("Uygulama kayıtlarına dayalı çalışma özeti", 14, 290);
    doc.text(`Sayfa ${page} / ${pages}`, 196, 290, { align: "right" });
  }
  return doc.output("blob");
}
