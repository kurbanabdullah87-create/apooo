import { drawDocumentHeading } from "./pdf-layout";
import { finishPdfTables } from "./pdf-table";
import { APP_NAME } from "@/config/app";
import { saveFile } from "@/lib/file-transfer";

const sections = [
  ["account", "Hesap"],
  ["workRecords", "İş ve çalışma kayıtları"],
  ["customers", "Müşteriler"],
  ["transactions", "Cari hareketler"],
  ["expenses", "Giderler"],
  ["settings", "Ayarlar"],
  ["messageTemplates", "Mesaj şablonları"],
] as const;
const labels: Record<string, string> = {
  id: "Kayıt kimliği",
  email: "E-posta",
  profile: "Profil",
  username: "Kullanıcı adı",
  name: "Ad",
  title: "Başlık",
  kind: "Tür",
  amount: "Tutar",
  date: "Tarih",
  occurred_on: "İşlem tarihi",
  created_at: "Oluşturulma",
  updated_at: "Güncellenme",
  profile_id: "Profil kimliği",
  phone: "Telefon",
  address: "Adres",
  description: "Açıklama",
  payload: "Ayrıntılar",
  status: "Durum",
  rate: "Ücret",
  notes: "Notlar",
  team_id: "Ekip kimliği",
  owner_id: "Sahip kimliği",
  exportedAt: "Dışa aktarma tarihi",
};

function printable(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Evet" : "Hayır";
  return String(value);
}

export function personalDataSections(data: Record<string, unknown>) {
  return sections.map(([key, title]) => {
    const source = data[key];
    const records = Array.isArray(source) ? source : source ? [source] : [];
    const lines: string[] = [];
    function fields(value: unknown, depth = 0) {
      if (!value || typeof value !== "object" || depth > 4) return;
      for (const [field, content] of Object.entries(value)) {
        if (content && typeof content === "object" && !Array.isArray(content)) {
          lines.push(`${"  ".repeat(depth)}${labels[field] ?? field}`);
          fields(content, depth + 1);
        } else if (Array.isArray(content)) {
          lines.push(`${"  ".repeat(depth)}${labels[field] ?? field} · ${content.length} öğe`);
          content.forEach((item, index) => {
            lines.push(`${"  ".repeat(depth + 1)}${index + 1}. öğe`);
            if (item && typeof item === "object") fields(item, depth + 2);
            else lines.push(`${"  ".repeat(depth + 2)}${printable(item)}`);
          });
        } else {
          lines.push(`${"  ".repeat(depth)}${labels[field] ?? field} · ${printable(content)}`);
        }
      }
    }
    records.forEach((record, index) => {
      lines.push(`${index + 1}. kayıt`);
      fields(record);
      lines.push("");
    });
    return { title, count: records.length, lines };
  });
}

async function font(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("PDF yazı tipi yüklenemedi.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

export async function exportPersonalPdf(data: Record<string, unknown>, fileName: string) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const [regular, bold] = await Promise.all([
    font("/fonts/DejaVuSans.ttf"),
    font("/fonts/DejaVuSans-Bold.ttf"),
  ]);
  pdf.addFileToVFS("DejaVuSans.ttf", regular);
  pdf.addFileToVFS("DejaVuSans-Bold.ttf", bold);
  pdf.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  pdf.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");
  let y = drawDocumentHeading(pdf,{business:{name:APP_NAME},title:"Kişisel verilerim",
    number:"Kişisel veri dışa aktarımı",date:printable(data.exportedAt)},v=>v);
  const newPage = () => {
    pdf.addPage();
    y = 20;
  };
  const line = (text: string, boldText = false, size = 10) => {
    pdf.setFont("DejaVu", boldText ? "bold" : "normal");
    pdf.setFontSize(size);
    for (const part of pdf.splitTextToSize(text, 178) as string[]) {
      if (y > 275) newPage();
      pdf.text(part, 16, y);
      y += size > 12 ? 8 : 5.5;
    }
  };
  line(`Dışa aktarma tarihi · ${printable(data.exportedAt)}`);
  y += 8;
  for (const section of personalDataSections(data)) {
    if (y > 260) newPage();
    line(`${section.title} · ${section.count}`, true, 13);
    if (!section.count) line("Kayıt yok");
    section.lines.forEach((content) => (content ? line(content) : (y += 3)));
    y += 6;
  }
  finishPdfTables(pdf,v=>v);
  await saveFile(pdf.output("blob"), fileName, true);
}
