import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { workspaceRolesQuery } from "@/lib/workspace-roles";

/** Workspace ownership comes from the protected profile row. */
const allFeaturesEnabled = (_feature: string): boolean => Boolean(true);
export function moduleIsEnabled(moduleAccess: Record<string, boolean>, module: string, isAdmin = false): boolean {
  return isAdmin || moduleAccess[module] !== false;
}
function loadAccessSnapshot(userId: string, signal: AbortSignal, roles: Promise<{ data: { role: string }[] | null; error: { message: string } | null }>) {
  return Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).abortSignal(signal).maybeSingle(),
    supabase.rpc("get_current_access").abortSignal(signal),
    supabase.rpc("get_current_module_access").abortSignal(signal),
    roles,
  ]);
}
export function useMe() {
  const queryClient = useQueryClient();
  const result = useQuery({
    queryKey: ["me"],
    networkMode: "always",
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      const user = await getAuthenticatedUserWithin();
      if (!user) return null;
      const defaultFreeFeatures: Record<string, boolean> = {
        panel: true, isler: true, cari: true, yevmiye: true, giderler: true, ayarlar: true, banka: true,
        gider_yakit: true, gider_yemek: true, gider_hirdavat: true, gider_vergi: true,
        gider_fis: true, gider_is_baglantisi: true, gider_butce: true,
        cari_kredi_kontrolu: true,
        taksit_kart_ekleme: true, taksit_plan_ekleme: true, taksit_odeme_kaydi: true,
        panel_finans_grafik: true, isler_kar_marji: true, randevu_rota: true,
        puantaj_csv: true, hesaplayici_gecmis: true,
      };
      if (offline) return {
        id: user.id, email: user.email ?? "", profile: null, isAdmin: false, accessCheckError: "Çevrimdışı; hesap yetkisi bağlantı gelince doğrulanacak.",
        featureAccessError: null, featureAccess: defaultFreeFeatures, moduleAccess: {}, moduleAccessError: null,
        canUseModule: (_module: string) => true,
        canUseFeature: allFeaturesEnabled,
        hasFullAccess: false, premiumExpiresAt: null, isUsta: false, isApprentice: false, canUsePayroll: false,
      };
      const requestController = new AbortController();
      const abortForQuery = () => requestController.abort(signal.reason);
      signal.addEventListener("abort", abortForQuery, { once: true });
      let timeout: ReturnType<typeof setTimeout> | undefined;
      let completed = false;
      let snapshot: { timedOut: true } | { timedOut: false; results: Awaited<ReturnType<typeof loadAccessSnapshot>> };
      try {
        snapshot = await Promise.race([
          loadAccessSnapshot(user.id, requestController.signal, queryClient.fetchQuery(workspaceRolesQuery(user.id))).then((results) => ({ timedOut: false as const, results })),
          new Promise<{ timedOut: true }>((resolve) => {
            timeout = setTimeout(() => {
              resolve({ timedOut: true });
              requestController.abort();
            }, 3_000);
          }),
        ]);
        completed = true;
      } finally {
        if (timeout) clearTimeout(timeout);
        signal.removeEventListener("abort", abortForQuery);
        if (!completed) requestController.abort();
      }
      if (signal.aborted) throw new DOMException("Permission request cancelled", "AbortError");
      if (snapshot.timedOut) {
        // Do not start an automatic retry loop or leave timed out requests alive.
        // TanStack Query will refresh on reconnect or when the user returns to the tab.
        return {
        id: user.id, email: user.email ?? "", profile: null, isAdmin: false,
        accessCheckError: "Sunucu yavaş yanıt verdi; uygulama yerel oturumla açıldı.",
        featureAccessError: null, featureAccess: defaultFreeFeatures, moduleAccess: {}, moduleAccessError: null,
        canUseModule: (_module: string) => true, canUseFeature: allFeaturesEnabled,
        hasFullAccess: false, premiumExpiresAt: null, isUsta: false, isApprentice: false, canUsePayroll: false,
        };
      }
      const [{ data: profile, error: profileError }, { data: access, error: accessError }, { data: moduleAccessData, error: moduleAccessError }, { data: apprenticeRoles, error: roleError }] = snapshot.results;
      // Fail closed if the access schema has not been migrated yet.
      const entitlement = accessError ? null : access?.[0] ?? null;
      const hasFullAccess = entitlement?.is_premium === true;
      const featureAccess = defaultFreeFeatures;
      const moduleAccess = moduleAccessError || !moduleAccessData || typeof moduleAccessData !== "object" || Array.isArray(moduleAccessData)
        ? {}
        : moduleAccessData as Record<string, boolean>;
      // Ownership and subscription are different things: a free account that
      // owns its workspace can use core operations, while paid modules remain gated.
      const hasApprenticeRole = Boolean(apprenticeRoles?.some((row) => row.role === "cirak"));
      const isWorkspaceOwner = profile?.team_id === user.id && !roleError && !hasApprenticeRole;
      const isTeamMember = Boolean(hasApprenticeRole || (profile?.team_id && profile.team_id !== user.id));
      return {
        id: user.id,
        email: user.email ?? "",
        profile,
        isAdmin: entitlement?.is_admin === true,
        accessCheckError: profileError?.message ?? accessError?.message ?? moduleAccessError?.message ?? roleError?.message ?? (!profile ? "Hesap profili doğrulanamadı." : null),
        featureAccessError: null,
        featureAccess,
        moduleAccess,
        moduleAccessError: moduleAccessError?.message ?? null,
        canUseModule: (module: string) => isTeamMember
          ? module === "ayarlar" || (module === "yevmiye" && moduleAccess.yevmiye === true)
          : moduleIsEnabled(moduleAccess, module, entitlement?.is_admin === true),
        canUseFeature: allFeaturesEnabled,
        hasFullAccess,
        premiumExpiresAt: entitlement?.expires_at ?? null,
        isUsta: isWorkspaceOwner,
        canUsePayroll: isWorkspaceOwner,
        isApprentice: isTeamMember,
      };
    },
  });
  const { refetch, data, dataUpdatedAt } = result;
  useEffect(() => {
    if (!data?.accessCheckError) return;
    const retry = () => { if (navigator.onLine) void refetch(); };
    const timer = window.setTimeout(retry, 10_000);
    window.addEventListener("online", retry);
    return () => { window.clearTimeout(timer); window.removeEventListener("online", retry); };
  }, [data?.accessCheckError, dataUpdatedAt, refetch]);
  return result;
}
