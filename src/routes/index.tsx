import { createFileRoute, redirect } from "@tanstack/react-router";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { Capacitor } from "@capacitor/core";
import { home, origin, renderLanding } from "@/seo/content.mjs";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const user = await getAuthenticatedUserWithin();
    if (user) throw redirect({ to: "/panel" });
    if (Capacitor.isNativePlatform()) throw redirect({ to: "/auth" });
  },
  head: () => ({
    meta: [
      { title: home.title },
      { name: "description", content: home.description },
      { property: "og:title", content: home.title },
      { property: "og:description", content: home.description },
    ],
    links: [{ rel: "canonical", href: origin + "/" }],
  }),
  component: Home,
});

function Home() {
  return <div dangerouslySetInnerHTML={{ __html: renderLanding() }}/>;
}
