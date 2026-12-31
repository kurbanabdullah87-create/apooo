import { useLegalPreferences } from "@/lib/legal-preferences";
import { LegalConsentGate } from "@/components/app/LegalConsent";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { recordAuthBounce } from "@/lib/auth-bounce";
import { AppShell } from "@/components/app/AppShell";
import { BusinessProfileProvider, businessProfilesQuery } from "@/lib/work-profiles";
import { useMe } from "@/hooks/use-me";
import { workspaceRolesQuery } from "@/lib/workspace-roles";

export const Route = createFileRoute("/_authenticated")({
  head: () => ({ meta: [{ name: "robots", content: "noindex,nofollow" }] }),
  pendingMs: 1000,
  pendingMinMs: 0,
  ssr: false,
  beforeLoad: async ({ location, context }) => {
    const user = await getAuthenticatedUserWithin();
    if (!user) {
      recordAuthBounce();
      throw redirect({ to: "/auth" });
    }
    if (location.pathname !== "/odemelerim") {
      const rolesQuery = workspaceRolesQuery(user.id);
      const cachedRoles = context.queryClient.getQueryData(rolesQuery.queryKey);
      const roles = cachedRoles && !cachedRoles.error
        ? context.queryClient.ensureQueryData({ ...rolesQuery, revalidateIfStale: true })
        : context.queryClient.fetchQuery(rolesQuery);
      const { data, error } = await roles
        .catch(() => ({ data: null, error: { message: "Rol doğrulanamadı." } }));
      const isUsta = error ? null : Boolean(data?.some((row) => row.role === "usta") && !data.some((row) => row.role === "cirak"));
      if (isUsta === false) throw redirect({ to: "/odemelerim" });
      if (isUsta) void context.queryClient.prefetchQuery(businessProfilesQuery(user.id));
    }
    return { legalUser: user };
  },
  component: AuthenticatedApp,
});

function AuthenticatedApp() {
  const { legalUser } = Route.useRouteContext();
  return <LegalConsentGate key={legalUser.id} user={legalUser}><BusinessProfileProvider><UsageTracker /><AppShell /></BusinessProfileProvider></LegalConsentGate>;
}

function UsageTracker() {
  const { status: legalStatus } = useLegalPreferences();
  const me = useMe();
  const sessionRecorded = useRef<string | null>(null);
  useEffect(() => {
    const userId = me.data?.id;
    if (!userId || !legalStatus.analytics) return;
    if (sessionRecorded.current !== userId) {
      sessionRecorded.current = userId;
      void supabase.rpc("record_app_usage", { _event_type: "session_start", _module: "app" });
    }
  }, [me.data?.id, legalStatus.analytics]);
  return null;
}
