import { createFileRoute, redirect } from "@tanstack/react-router";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { siteDescription } from "@/lib/public-site-content";
import { SITE_TITLE, SITE_ORIGIN } from "@/lib/site-seo";
import { AuthPage } from "./auth";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const user = await getAuthenticatedUserWithin();
    if (user) throw redirect({ to: "/panel" });
  },
  head: () => ({
    meta: [{ title: SITE_TITLE }, { name: "description", content: siteDescription }, { property: "og:title", content: SITE_TITLE }, { property: "og:description", content: siteDescription }, { property: "og:url", content: `${SITE_ORIGIN}/` }],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/` }, { rel: "stylesheet", href: "/public-site.css" }],
  }),
  component: AuthPage,
});
