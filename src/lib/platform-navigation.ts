import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export const defaultNavigation = ["/panel", "/isler", "/cari", "/yevmiye", "/ekipman"];
export const defaultPanelOrder = ["overdue", "due", "jobs"];
const key = ["platform-navigation"] as const;

export function usePlatformNavigation() {
  return useQuery({
    queryKey: key, staleTime: 60_000, retry: false, refetchOnWindowFocus: "always",
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_navigation").select("mobile_nav,quick_add_visible,panel_order,workspace_audiences").eq("id", 1).single();
      if (error) throw error;
      return data;
    },
  });
}

export function useSavePlatformNavigation() {
  const qc = useQueryClient();
  return async (changes: { mobile_nav?: string[]; quick_add_visible?: boolean; panel_order?: string[]; workspace_audiences?: Json }) => {
    const { data, error } = await supabase.from("platform_navigation").update(changes)
      .eq("id", 1).select("mobile_nav,quick_add_visible,panel_order,workspace_audiences").single();
    if (error || !data) throw new Error("Menü sırası kaydedilemedi. Yönetici yetkinizi kontrol edin.");
    qc.setQueryData(key, data);
  };
}
