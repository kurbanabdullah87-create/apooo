import { createFileRoute, redirect } from "@tanstack/react-router";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { APP_NAME } from "@/config/app";

/** Open the installed PWA directly at the application entry instead of a marketing page. */
export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const user = await getAuthenticatedUserWithin();
    throw redirect({ to: user ? "/panel" : "/auth" });
  },
  head: () => ({ meta: [{ title: APP_NAME }] }),
  component: () => null,
});
