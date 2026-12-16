import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { validateReceiptImage } from "@/lib/security/fileFirewall";

const client = supabase as unknown as SupabaseClient;
export const appBrandingKey = ["app-branding"] as const;
export const defaultBrandMark = "/brand-mark-v3.svg";

export function useAppBranding() {
  return useQuery({
    queryKey: appBrandingKey,
    queryFn: async () => {
      const { data, error } = await client.from("app_branding").select("logo_url").eq("id", 1).maybeSingle();
      if (error) throw error;
      return (data?.logo_url as string | null | undefined) ?? null;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useSaveAppLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File | null) => {
      let logoUrl: string | null = null;
      if (file) {
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("PNG, JPEG veya WebP biçiminde bir görsel seçin.");
        if (file.size > 2 * 1024 * 1024) throw new Error("Logo dosyası en fazla 2 MB olabilir.");
        const safeLogo = await validateReceiptImage(file);
        const ext = safeLogo.file.type === "image/jpeg" ? "jpg" : safeLogo.file.type.slice("image/".length);
        const path = `logo-${Date.now()}.${ext}`;
        const { error: uploadError } = await client.storage.from("app-branding").upload(path, safeLogo.file, { upsert: true, contentType: safeLogo.file.type, cacheControl: "3600" });
        if (uploadError) throw uploadError;
        logoUrl = `${client.storage.from("app-branding").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
      }
      const { error } = await client.from("app_branding").upsert({ id: 1, logo_url: logoUrl, updated_at: new Date().toISOString() });
      if (error) throw error;
      return logoUrl;
    },
    onSuccess: async (logoUrl) => {
      queryClient.setQueryData(appBrandingKey, logoUrl);
      await queryClient.invalidateQueries({ queryKey: appBrandingKey });
    },
  });
}
