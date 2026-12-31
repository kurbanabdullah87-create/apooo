import { useLegalPreferences } from "@/lib/legal-preferences";
import { LegalConsentGate } from "@/components/app/LegalConsent";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { recordAuthBounce } from "@/lib/auth-bounce";
import { AppShell } from "@/components/app/AppShell";
import { BusinessProfileProvider } from "@/lib/work-profiles";
import { useMe } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated")({
  head: () => ({ meta: [{ name: "robots", content: "noindex,nofollow" }] }),
  pendingMs: 1000,
  pendingMinMs: 0,
  ssr: false,
  beforeLoad: async ({ location }) => {
    const user = await getAuthenticatedUserWithin();
    if (!user) {
      recordAuthBounce();
      throw redirect({ to: "/auth" });
    }
    if (location.pathname !== "/odemelerim") {
      const isUsta = await workspaceOwner(user.id);
      if (isUsta === false) throw redirect({ to: "/odemelerim" });
    }
    return { legalUser: user };
  },
  component: AuthenticatedApp,
});

let ownerCheck: { id: string; until: number; result: Promise<boolean | null> } | undefined;
function workspaceOwner(id: string): Promise<boolean | null> {
  if (ownerCheck?.id === id && ownerCheck.until > Date.now()) return ownerCheck.result;
  const result = Promise.all([
    supabase.rpc("is_team_usta"),
    supabase.from("user_roles").select("role").eq("user_id", id).eq("role", "cirak").limit(1),
  ]).then(([owner, roles]) => owner.error || roles.error ? null : owner.data === true && !roles.data?.length).catch(() => null);
  ownerCheck = { id, until: Date.now() + 60_000, result };
  void result.then((value) => { if (value === null && ownerCheck?.result === result) ownerCheck = undefined; });
  return result;
}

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
