import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";

/** Workspace ownership comes from the protected profile row. */
const allFeaturesEnabled = (_feature: string): boolean => Boolean(true);
export function moduleIsEnabled(moduleAccess: Record<string, boolean>, module: string, isAdmin = false): boolean {
  return isAdmin || moduleAccess[module] !== false;
}
function loadAccessSnapshot(userId: string, signal: AbortSignal) {
  return Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).abortSignal(signal).maybeSingle(),
    supabase.rpc("is_app_admin" as never).abortSignal(signal),
    supabase.rpc("get_current_module_access").abortSignal(signal),
  ]);
}
export function useMe() {
  return useQuery({
    queryKey: ["me"],
    networkMode: "always",
    staleTime: 10 * 60_000,
    refetchOnMount: false,
    queryFn: async ({ signal }) => {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      const user = await getAuthenticatedUserWithin();
      if (!user) return null;
      if (offline) return {
        id: user.id, email: user.email ?? "", profile: null, isAdmin: false, accessCheckError: null,
        featureAccessError: null, featureAccess: {}, moduleAccess: {}, moduleAccessError: null,
        canUseModule: (_module: string) => true,
        canUseFeature: allFeaturesEnabled,
        hasFullAccess: true, premiumExpiresAt: null, isUsta: false, canUsePayroll: true,
      };
      const requestController = new AbortController();
      const abortForQuery = () => requestController.abort(signal.reason);
      signal.addEventListener("abort", abortForQuery, { once: true });
      let timeout: ReturnType<typeof setTimeout> | undefined;
      let completed = false;
      let snapshot: { timedOut: true } | { timedOut: false; results: Awaited<ReturnType<typeof loadAccessSnapshot>> };
      try {
        snapshot = await Promise.race([
          loadAccessSnapshot(user.id, requestController.signal).then((results) => ({ timedOut: false as const, results })),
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
        featureAccessError: null, featureAccess: {}, moduleAccess: {}, moduleAccessError: null,
        canUseModule: (_module: string) => true, canUseFeature: allFeaturesEnabled,
        hasFullAccess: true, premiumExpiresAt: null, isUsta: true, canUsePayroll: true,
        };
      }
      const [{ data: profile }, { data: admin, error: accessError }, { data: moduleAccessData, error: moduleAccessError }] = snapshot.results;
      const isAdmin = !accessError && admin === true;
      const moduleAccess = moduleAccessError || !moduleAccessData || typeof moduleAccessData !== "object" || Array.isArray(moduleAccessData)
        ? {}
        : moduleAccessData as Record<string, boolean>;
      const isWorkspaceOwner = profile?.team_id === user.id;
      return {
        id: user.id,
        email: user.email ?? "",
        profile,
        isAdmin,
        accessCheckError: accessError?.message ?? null,
        featureAccessError: null,
        featureAccess: {},
        moduleAccess,
        moduleAccessError: moduleAccessError?.message ?? null,
        canUseModule: (module: string) => moduleIsEnabled(moduleAccess, module, isAdmin),
        canUseFeature: allFeaturesEnabled,
        hasFullAccess: true,
        premiumExpiresAt: null,
        isUsta: isWorkspaceOwner,
        canUsePayroll: true,
      };
    },
  });
}
