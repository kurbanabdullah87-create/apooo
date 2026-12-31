import { createFileRoute, redirect, lazyRouteComponent } from "@tanstack/react-router";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { siteDescription } from "@/lib/public-site-content";
import { SITE_TITLE, SITE_ORIGIN } from "@/lib/site-seo";
const AuthPage = lazyRouteComponent(() => import("@/components/app/AuthPage"), "AuthPage");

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
  component: HomeEntry,
});

function HomeEntry() {
  return (
    <>
      <AuthPage />
      <section aria-labelledby="product-overview" className="border-t border-border bg-background px-6 py-12 text-foreground">
        <div className="mx-auto max-w-4xl">
          <h2 id="product-overview" className="text-2xl font-semibold">Yevmiye ve cari takip uygulaması</h2>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
            Yevmiyelerim, usta ve esnaf için çalışma günlerini, çırak ödemelerini ve müşteri hesaplarını takip etmeye yardımcı olur. Tahsilatları, avansları ve giderleri kaydedip kalan bakiyeyi görebilirsiniz.
          </p>
          <nav aria-label="Özellik rehberleri" className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-primary">
            <a className="underline underline-offset-4" href="/yevmiye-programi/">Yevmiye programı</a>
            <a className="underline underline-offset-4" href="/cari-takip/">Cari hesap takibi</a>
            <a className="underline underline-offset-4" href="/cirak-odeme-takibi/">Çırak ödeme takibi</a>
            <a className="underline underline-offset-4" href="/yevmiye-hesaplama/">Yevmiye hesaplama</a>
          </nav>
        </div>
      </section>
    </>
  );
}
