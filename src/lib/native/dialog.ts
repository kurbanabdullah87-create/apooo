import { Capacitor } from "@capacitor/core";
import { Dialog } from "@capacitor/dialog";

export async function confirmAction(message: string, title = "İşlem onayı") {
  if (!Capacitor.isNativePlatform()) return window.confirm(message);
  try {
    const { value } = await Dialog.confirm({ title, message, okButtonTitle: "Devam et", cancelButtonTitle: "Vazgeç" });
    return value;
  } catch {
    return false;
  }
}

export async function promptAction(message: string, inputText = "", title = "Bilgi girin") {
  if (!Capacitor.isNativePlatform()) return window.prompt(message, inputText);
  try {
    const { value, cancelled } = await Dialog.prompt({ title, message, inputText, okButtonTitle: "Kaydet", cancelButtonTitle: "Vazgeç" });
    return cancelled ? null : value;
  } catch {
    return null;
  }
}
