import { createFileRoute, redirect, lazyRouteComponent } from "@tanstack/react-router";
import { APP_NAME } from "@/config/app";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { isAuthBounceStopped, recordAuthBounce } from "@/lib/auth-bounce";

const AuthPage = lazyRouteComponent(() => import("@/components/app/AuthPage"), "AuthPage");

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: `Giriş — ${APP_NAME}` },
      { name: "description", content: `${APP_NAME} hesabınıza güvenli şekilde giriş yapın.` },
      { name: "robots", content: "noindex,nofollow" },
      { property: "og:title", content: `Giriş — ${APP_NAME}` },
      { property: "og:description", content: `${APP_NAME} hesabınıza güvenli şekilde giriş yapın.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async () => {
    if (isAuthBounceStopped()) return;
    const user = await getAuthenticatedUserWithin();
    if (user) {
      if (!recordAuthBounce()) return;
      throw redirect({ to: "/panel" });
    }
  },
  component: AuthPage,
});
