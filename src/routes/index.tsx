import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { APP_NAME } from "@/config/app";

/** Open the installed PWA directly at the application entry instead of a marketing page. */
export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    throw redirect({ to: data.user ? "/panel" : "/auth" });
  },
  head: () => ({ meta: [{ title: APP_NAME }] }),
  component: () => null,
});
