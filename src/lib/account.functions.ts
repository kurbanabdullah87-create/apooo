import { supabase } from "@/integrations/supabase/client";

export async function deleteMyAccount(): Promise<{ deleted: true }> {
  const { data, error } = await supabase.functions.invoke<{ deleted: boolean }>("delete-account", { body: {} });
  if (error || data?.deleted !== true) throw new Error("Hesap silinemedi. Oturumu ve bağlantıyı kontrol edip yeniden deneyin.");
  return { deleted: true };
}
