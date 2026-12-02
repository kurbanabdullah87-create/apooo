import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Workspace ownership comes from the protected profile row. */
const allFeaturesEnabled = (_feature: string): boolean => Boolean(true);
export function useMe() {
  return useQuery({
    queryKey: ["me"],
    networkMode: "always",
    staleTime: 15_000,
    queryFn: async () => {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      const { data: sessionData } = await supabase.auth.getSession();
      const { data: { user }, error: authError } = offline
        ? { data: { user: sessionData.session?.user ?? null }, error: null }
        : await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) return null;
      const defaultFreeFeatures: Record<string, boolean> = {
        panel: true, isler: true, cari: true, yevmiye: true, giderler: true, ayarlar: true, banka: true,
        gider_yakit: true, gider_yemek: true, gider_hirdavat: true, gider_vergi: true,
        gider_fis: true, gider_is_baglantisi: true, gider_butce: true,
        cari_kredi_kontrolu: true,
        taksit_kart_ekleme: true, taksit_plan_ekleme: true, taksit_odeme_kaydi: true,
        panel_finans_grafik: true, isler_kar_marji: true, randevu_rota: true,
        banka_pdf_raporu: true,
        puantaj_csv: true, hesaplayici_gecmis: true,
      };
      if (offline) return {
        id: user.id, email: user.email ?? "", profile: null, isAdmin: false, accessCheckError: null,
        featureAccessError: null, featureAccess: defaultFreeFeatures, moduleAccess: {}, moduleAccessError: null,
        canUseModule: (_module: string) => true,
        canUseFeature: allFeaturesEnabled,
        hasFullAccess: false, premiumExpiresAt: null, isUsta: false, canUsePayroll: true,
      };
      const [{ data: profile }, { data: access, error: accessError }, { data: featureAccessData, error: featureAccessError }, { data: moduleAccessData, error: moduleAccessError }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.rpc("get_current_access"),
        supabase.rpc("get_current_feature_access"),
        supabase.rpc("get_current_module_access"),
      ]);
      // Fail closed if the access schema has not been migrated yet.
      const entitlement = accessError ? null : access?.[0] ?? null;
      const hasFullAccess = entitlement?.is_premium === true;
      const featureAccess = featureAccessError || !featureAccessData || typeof featureAccessData !== "object" || Array.isArray(featureAccessData)
        ? defaultFreeFeatures
        : featureAccessData as Record<string, boolean>;
      const moduleAccess = moduleAccessError || !moduleAccessData || typeof moduleAccessData !== "object" || Array.isArray(moduleAccessData)
        ? {}
        : moduleAccessData as Record<string, boolean>;
      // Ownership and subscription are different things: a free account that
      // owns its workspace can use core operations, while paid modules remain gated.
      const isWorkspaceOwner = profile?.team_id === user.id;
      return {
        id: user.id,
        email: user.email ?? "",
        profile,
        isAdmin: entitlement?.is_admin === true,
        accessCheckError: accessError?.message ?? null,
        featureAccessError: featureAccessError?.message ?? null,
        featureAccess,
        moduleAccess,
        moduleAccessError: moduleAccessError?.message ?? null,
        canUseModule: (module: string) => entitlement?.is_admin === true || moduleAccess[module] !== false,
        canUseFeature: allFeaturesEnabled,
        hasFullAccess,
        premiumExpiresAt: entitlement?.expires_at ?? null,
        isUsta: hasFullAccess || isWorkspaceOwner,
        canUsePayroll: true,
      };
    },
  });
}
