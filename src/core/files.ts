import type { Entry } from "./archive";
import { saveFile } from "@/lib/file-transfer";
export async function photo(file: File) {
  const source = await createImageBitmap(file);
  const c = document.createElement("canvas"),
    ratio = Math.min(1, 1280 / Math.max(source.width, source.height));
  c.width = Math.round(source.width * ratio);
  c.height = Math.round(source.height * ratio);
  c.getContext("2d")!.drawImage(source, 0, 0, c.width, c.height);
  source.close();
  return c.toDataURL("image/jpeg", 0.78);
}
export async function pdf(row: Entry, lines: string[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  const clean = (s: string) =>
    s
      .replaceAll("ı", "i")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  doc.setFontSize(16);
  doc.text(clean(row.name).slice(0, 55), 14, 18);
  doc.setFontSize(11);
  let y = 30;
  for (const line of [row.day, ...lines])
    for (const part of doc.splitTextToSize(clean(line), 180) as string[]) {
      if (y > 275) {
        doc.addPage();
        y = 18;
      }
      doc.text(part, 14, y);
      y += 6;
    }
  for (const image of [row.image, row.after, row.ink])
    if (image) {
      const info = doc.getImageProperties(image),
        scale = Math.min(170 / info.width, 95 / info.height),
        h = scale * info.height;
      if (y + h > 278) {
        doc.addPage();
        y = 18;
      }
      doc.addImage(image, info.fileType, 14, y, info.width * scale, h);
      y += h + 5;
    }
  await saveFile(doc.output("blob"), "saha-" + row.day + ".pdf");
}
