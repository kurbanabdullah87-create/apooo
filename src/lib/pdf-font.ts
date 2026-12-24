import type { jsPDF } from "jspdf";

async function fontData(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("PDF yazı tipi yüklenemedi.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

export async function preparePdfText(doc: jsPDF): Promise<(value: string) => string> {
  try {
    const [regular, bold] = await Promise.all([
      fontData("/fonts/DejaVuSans.ttf"),
      fontData("/fonts/DejaVuSans-Bold.ttf"),
    ]);
    doc.addFileToVFS("DejaVuSans.ttf", regular);
    doc.addFileToVFS("DejaVuSans-Bold.ttf", bold);
    doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
    doc.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");
    doc.setFont("DejaVu", "normal");
    return (value) => value;
  } catch {
    // A PDF can still be exported when the font is unavailable offline.
    return (value) => value.replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
}
