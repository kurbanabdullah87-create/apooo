import { supabase } from "@/integrations/supabase/client";

export async function deleteMyAccount(): Promise<{ deleted: true }> {
  const { data, error } = await supabase.functions.invoke<{ deleted: boolean }>("delete-account", { body: {} });
  if (error) {
    const response = (error as { context?: Response }).context;
    if (response instanceof Response) {
      const detail = await response.clone().json().catch(() => null) as { error?: string } | null;
      if (detail?.error === "shared_workspace") throw new Error("Ortak çalışma alanınızda başka üyeler var. Hesabı silmeden önce çalışma alanını ayırın.");
      if (detail?.error === "rate_limited") throw new Error("Çok fazla deneme yapıldı. Bir saat sonra yeniden deneyin.");
    }
  }
  if (error || data?.deleted !== true) throw new Error("Hesap silinemedi. Oturumu ve bağlantıyı kontrol edip yeniden deneyin.");
  return { deleted: true };
}
