const MAX_FILE_SIZE = 5 * 1024 * 1024;
const signatures: Record<string, number[][]> = {
  "image/jpeg": [[0xff, 0xd8, 0xff]],
  "image/png": [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  "image/webp": [[0x52, 0x49, 0x46, 0x46]],
  "application/pdf": [[0x25, 0x50, 0x44, 0x46, 0x2d]],
};

export async function validateReceiptImage(file: File): Promise<{ file: File; sha256: string }> {
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) throw new Error("Dosya 5 MB sınırını aşamaz.");
  const signature = signatures[file.type];
  if (!signature) throw new Error("Yalnızca JPEG, PNG, WEBP veya PDF dosyaları kabul edilir.");
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matches = signature.some((bytes) => bytes.every((byte, index) => header[index] === byte))
    && (file.type !== "image/webp" || String.fromCharCode(...header.subarray(8, 12)) === "WEBP");
  if (!matches) throw new Error("Dosya içeriği uzantı ve dosya türüyle uyuşmuyor.");

  let safeFile = file;
  if (file.type.startsWith("image/")) {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) { bitmap.close(); throw new Error("Görsel güvenli biçimde işlenemedi."); }
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Görsel dönüştürülemedi.")), file.type));
    safeFile = new File([blob], `${crypto.randomUUID()}.${file.type === "image/jpeg" ? "jpg" : file.type.slice(6)}`, { type: file.type });
  }
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return { file: safeFile, sha256 };
}

export function hasReceiptDigest(scope: string, digest: string) {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(`saha.receipts.${scope}`) || "[]");
    return Array.isArray(saved) && saved.includes(digest);
  } catch { return false; }
}

export function rememberReceiptDigest(scope: string, digest: string) {
  try {
    const key = `saha.receipts.${scope}`;
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || "[]");
    const saved = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
    localStorage.setItem(key, JSON.stringify([...saved.filter((item) => item !== digest), digest].slice(-500)));
  } catch { /* Duplicate tracking is best-effort on this device. */ }
}
