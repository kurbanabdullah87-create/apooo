import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";

export async function saveFile(blob: Blob, fileName: string, reportFailure = false) {
  const safeName =
    Array.from(fileName, (c) => (c.charCodeAt(0) < 32 ? "_" : c))
      .join("")
      .replace(/[<>:"/\\|?*]/g, "_")
      .replace(/\.\.+/g, "_")
      .replace(/^\.+/, "")
      .slice(0, 160) || "download";
  const file = new File([blob], safeName, { type: blob.type || "application/octet-stream" });
  if (Capacitor.isNativePlatform()) {
    try {
      const { shareNativeFileOrText } = await import("@/lib/native/androidBridge");
      await shareNativeFileOrText({ title: safeName, file });
    } catch (error) {
      if (reportFailure) throw error;
      if (!(error instanceof Error && /cancel|dismiss/i.test(error.message)))
        toast.error("Dosya paylaşım menüsü açılamadı.");
    }
    return;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
