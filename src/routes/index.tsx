import { createFileRoute, redirect } from "@tanstack/react-router";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { APP_NAME } from "@/config/app";

/** Open the application directly at its sign-in screen or panel. */
export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const user = await getAuthenticatedUserWithin();
    throw redirect({ to: user ? "/panel" : "/auth" });
  },
  head: () => ({ meta: [{ title: APP_NAME }] }),
  component: () => null,
});
