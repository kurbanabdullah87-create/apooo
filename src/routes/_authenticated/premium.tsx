import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { pageHead } from "@/lib/work";

export const Route = createFileRoute("/_authenticated/premium")({
  head: () => pageHead("Ücretsiz kullanım", "Yevmiyelerim hesap erişimi."),
  component: FreeAccessPage,
});

function FreeAccessPage() {
  return <main className="mx-auto max-w-2xl space-y-5 p-4 sm:p-6">
    <Link to="/panel" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary"><ArrowLeft className="size-4"/>Panele dön</Link>
    <section className="space-y-3 rounded-2xl border bg-card p-5">
      <ShieldCheck className="size-8 text-primary"/>
      <h1 className="text-2xl font-semibold">Ücretsiz kullanım</h1>
      <p className="text-sm leading-6 text-muted-foreground">Uygulama ücretsizdir. Hesabınızın kullanabildiği araçlara menüden erişebilirsiniz.</p>
      <p className="text-sm leading-6 text-muted-foreground">Önceden başlatılmış bir Google Play aboneliğiniz varsa <a className="text-primary underline" href="https://play.google.com/store/account/subscriptions" target="_blank" rel="noopener noreferrer">Google Play üzerinden yönetebilirsiniz</a>.</p>
    </section>
  </main>;
}
