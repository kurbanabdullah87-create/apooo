import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, BadgeCheck, CreditCard, Crown, LoaderCircle, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { getGooglePlayProducts, isGooglePlayBillingAvailable, purchasePlayProduct, restorePlayPurchases, type GooglePlayProduct, type GooglePlayProductId } from "@/lib/billing/googlePlayBilling";
import { pageHead } from "@/lib/work";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/premium")({
  head: () => pageHead("Planlar", "Ücretsiz ve Premium plan ayrıntıları ve Google Play aboneliği."),
  component: PremiumPage,
});

const benefits = [
  "Cari hesaplarda kredi limiti, vade takibi ve bloke araçları",
  "Kredi kartı ve alışveriş taksit planları",
  "Gider bütçeleri ve kategori limitleri",
  "Banka hareketleri için ayrıntılı PDF raporu",
  "İş bağlantılı gider ve kârlılık takibi",
];
const friendlyError = (error: unknown) => error instanceof DOMException && error.name === "AbortError"
  ? "Satın alma iptal edildi. İstediğinde yeniden deneyebilirsin."
  : "İşlem tamamlanamadı. Google Play bağlantını kontrol edip yeniden dene.";

function PremiumPage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const [available, setAvailable] = useState(false);
  const [products, setProducts] = useState<GooglePlayProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<GooglePlayProductId | "restore" | null>(null);
  const prices = useMemo(() => new Map(products.map((product) => [product.itemId, new Intl.NumberFormat(navigator.language, { style: "currency", currency: product.price.currency }).format(product.price.value)])), [products]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const supported = await isGooglePlayBillingAvailable();
        if (!active) return;
        setAvailable(supported);
        if (!supported) return;
        const catalog = await getGooglePlayProducts();
        if (active) setProducts(catalog);
      } catch {
        if (active) setError("Google Play plan bilgileri şu anda alınamıyor.");
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);

  async function buy(productId: GooglePlayProductId) {
    if (busy) return;
    setBusy(productId);
    try {
      const result = await purchasePlayProduct(productId);
      toast.success(result.active ? "Premium erişimin doğrulandı." : "Satın alma doğrulanamadı.");
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    } catch (cause) { toast.error(friendlyError(cause)); }
    finally { setBusy(null); }
  }

  async function restore() {
    if (busy) return;
    setBusy("restore");
    try {
      const results = await restorePlayPurchases();
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success(results.some((result) => result.active) ? "Aktif Google Play aboneliğin geri yüklendi." : "Bu Google Play hesabında etkin bir Premium abonelik bulunamadı.");
    } catch (cause) { toast.error(friendlyError(cause)); }
    finally { setBusy(null); }
  }

  const subscriptionEnd = me.data?.premiumExpiresAt ? new Date(me.data.premiumExpiresAt) : null;
  const validEnd = subscriptionEnd && Number.isFinite(subscriptionEnd.getTime());
  const monthly = products.find((product) => product.itemId === "saha_pro_aylik");
  const annual = products.find((product) => product.itemId === "saha_pro_yillik");

  return <main className="mx-auto min-h-[70dvh] max-w-5xl space-y-5 pb-8">
    <div className="flex items-center gap-3"><Button asChild type="button" variant="ghost" size="icon" aria-label="Panele dön"><Link to="/panel"><ArrowLeft className="size-4"/></Link></Button><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Hesap planın</p><h1 className="text-2xl font-bold sm:text-3xl">Ücretsiz ve Premium</h1></div></div>

    <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-card via-card to-primary/[.10] p-5 sm:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/10 blur-3xl"/>
      <div className="relative grid gap-6 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
        <div><span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"><Crown className="size-3.5"/>{me.data?.hasFullAccess ? "Premium erişimi açık" : "Ücretsiz plan"}</span><h2 className="mt-4 max-w-xl text-2xl font-bold leading-tight sm:text-4xl">İşini ve finansını tek yerde daha ayrıntılı yönet.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">Temel kayıtlar ücretsiz kullanılmaya devam eder. Premium, aşağıdaki ek araçları açar; erişim hesabına sunucu tarafından tanımlanır.</p>
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">{benefits.map((benefit) => <li key={benefit} className="flex items-start gap-2 text-sm"><BadgeCheck className="mt-0.5 size-4 shrink-0 text-primary"/><span>{benefit}</span></li>)}</ul>
        </div>
        <aside className="rounded-2xl border bg-background/75 p-4 shadow-xl shadow-black/10 backdrop-blur"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="size-5"/></span><div><p className="font-semibold">Abonelik durumu</p><p className="text-xs text-muted-foreground">Google Play tarafından doğrulanır</p></div></div>
          <p className="mt-4 text-lg font-bold">{me.data?.hasFullAccess ? "Premium etkin" : "Ücretsiz plan etkin"}</p>
          {me.data?.hasFullAccess && validEnd && <p className="mt-1 text-sm text-muted-foreground">Erişim bitişi: {subscriptionEnd.toLocaleDateString("tr-TR", { year: "numeric", month: "long", day: "numeric" })}</p>}
          <p className="mt-3 text-xs leading-5 text-muted-foreground">Satın alma Google Play ekranında tamamlanır. Ücretsiz deneme uygunsa, deneme süresi, bitiş tarihi ve sonrasındaki ücret ödeme onayından önce Play ekranında gösterilir; uygun bir ödeme yöntemi istenebilir.</p>
          <div className="mt-4 flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => void restore()} disabled={!available || loading || Boolean(busy)}>{busy === "restore" ? <LoaderCircle className="size-4 animate-spin"/> : <RotateCcw className="size-4"/>}Satın alımları geri yükle</Button><a href="https://play.google.com/store/account/subscriptions" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted"><ArrowUpRight className="size-4"/>Aboneliği yönet</a></div>
        </aside>
      </div>
    </section>

    {error && <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-muted-foreground">{error}</p>}
    {!loading && !available && <section className="flex items-start gap-3 rounded-2xl border bg-card p-4"><CreditCard className="mt-0.5 size-5 shrink-0 text-primary"/><div><h2 className="font-semibold">Google Play ödeme ortamı bulunamadı</h2><p className="mt-1 text-sm leading-5 text-muted-foreground">Abonelik satın alma yalnızca Google Play faturalandırması etkin olan Play Store uygulama ortamında açılır. Bu web tarayıcısında ödeme formu veya IBAN ile tahsilat yapılmaz.</p></div></section>}

    <section aria-label="Premium abonelik planları" className="grid gap-4 md:grid-cols-2">
      {([monthly, annual] as const).map((product, index) => {
        const id: GooglePlayProductId = index === 0 ? "saha_pro_aylik" : "saha_pro_yillik";
        const title = index === 0 ? "Aylık Premium" : "Yıllık Premium";
        return <article key={id} className={`relative rounded-2xl border bg-card p-5 transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-xl ${index === 1 ? "border-primary/30" : ""}`}>
          {index === 1 && <span className="absolute right-4 top-4 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary">Yıllık plan</span>}
          <p className="text-sm font-semibold text-muted-foreground">{title}</p><p className="mt-2 text-3xl font-bold tabular-nums">{product ? prices.get(id) : loading ? "…" : "Play Store fiyatı"}<span className="ml-1 text-sm font-medium text-muted-foreground">/{index === 0 ? "ay" : "yıl"}</span></p>
          {product?.freeMonthTrial && <div className="mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[.06] p-3 text-sm"><p className="font-semibold text-emerald-700 dark:text-emerald-300">İlk 1 ay ücretsiz</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Deneme bitince {prices.get(id)}/{"ay"} tahsil edilir. Başlangıç ve yenileme günü ödeme onayından önce Google Play tarafından gösterilir.</p></div>}
          <p className="mt-3 min-h-10 text-xs leading-5 text-muted-foreground">{product?.description || "Plan kapsamı ve yenileme koşulları Google Play satın alma ekranında gösterilir."}</p>
          <Button type="button" className="mt-4 w-full" disabled={!available || !product || Boolean(busy)} onClick={() => void buy(id)}>{busy === id ? <LoaderCircle className="size-4 animate-spin"/> : <Sparkles className="size-4"/>}{product?.freeMonthTrial ? "Google Play ile 1 ay ücretsiz başla" : "Google Play ile devam et"}</Button>
          <p className="mt-2 text-center text-[10px] leading-4 text-muted-foreground">Ücret ve yenileme, Play Store ödeme penceresinde onaylanır.</p>
        </article>;
      })}
    </section>
    <p className="text-center text-xs text-muted-foreground">Aboneliği istediğin zaman Google Play hesap ayarlarından yönetebilir veya iptal edebilirsin. Uygulamayı kaldırmak aboneliği iptal etmez.</p>
  </main>;
}
