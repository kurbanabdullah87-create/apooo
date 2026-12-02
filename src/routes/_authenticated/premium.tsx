import { getAppLocale } from "@/lib/locale";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, Award, Check, CheckCircle2, CircleHelp, LoaderCircle, RefreshCw, ShieldCheck, Sparkles, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { getGooglePlayProducts, isGooglePlayBillingAvailable, purchasePlayProduct, restorePlayPurchases, type GooglePlayProduct } from "@/lib/billing/googlePlayBilling";
import { pageHead } from "@/lib/work";
import { APP_NAME } from "@/config/app";

export const Route = createFileRoute("/_authenticated/premium")({
  head: () => pageHead("Planlar", "Ücretsiz ve Premium planlarını karşılaştırın."),
  component: PremiumPage,
});

const skuForPlan = { premium_monthly: "saha_pro_aylik", premium_annual: "saha_pro_yillik" } as const;
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.sahav2.app";

function oneMonthFromNow() {
  const date = new Date();
  const day = date.getDate();
  date.setMonth(date.getMonth() + 1);
  if (date.getDate() < day) date.setDate(0);
  return date;
}

function PremiumPage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const [playAvailable, setPlayAvailable] = useState(false);
  const [playChecked, setPlayChecked] = useState(false);
  const [playProducts, setPlayProducts] = useState<GooglePlayProduct[]>([]);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const plans = useQuery({ queryKey: ["plan-catalog"], queryFn: async () => {
    const { data, error } = await supabase.rpc("get_plan_catalog");
    if (error) throw error;
    return data ?? [];
  }});
  const campaigns = useQuery({ queryKey: ["plan-campaigns"], queryFn: async () => {
    const { data, error } = await supabase.rpc("list_plan_campaigns");
    if (error) throw error;
    return data ?? [];
  }});

  useEffect(() => {
    let active = true;
    void isGooglePlayBillingAvailable().then(async (available) => {
      if (!active) return;
      setPlayAvailable(available);
      setPlayChecked(true);
      if (available) {
        try { const products = await getGooglePlayProducts(); if (active) setPlayProducts(products); }
        catch { if (active) setErrorMessage("Google Play ürün fiyatları yüklenemedi. Daha sonra tekrar deneyin."); }
      }
    });
    return () => { active = false; };
  }, []);

  const activeCampaigns = (planCode: string) => (campaigns.data ?? []).filter((campaign) =>
    campaign.enabled && Date.parse(campaign.starts_at) <= Date.now() && Date.parse(campaign.ends_at) > Date.now()
    && (campaign.applies_to === "all" || campaign.applies_to === planCode));
  const sortedPlans = [...(plans.data ?? [])].sort((a, b) => {
    const rank = (code: string) => code === "free" ? 0 : code === "premium_monthly" ? 1 : 2;
    return rank(a.plan_code) - rank(b.plan_code);
  });
  const productBySku = useMemo(() => new Map(playProducts.map((product) => [product.itemId, product])), [playProducts]);
  const monthlyPlan = sortedPlans.find((plan) => plan.plan_code === "premium_monthly");
  const yearlyPlan = sortedPlans.find((plan) => plan.plan_code === "premium_annual");
  const planPrice = (plan: (typeof sortedPlans)[number]) => {
    const campaign = activeCampaigns(plan.plan_code).sort((a, b) => b.discount_percent - a.discount_percent)[0];
    return Number((Number(plan.amount) * (100 - (campaign?.discount_percent ?? 0)) / 100).toFixed(2));
  };
  const yearlyMonths = Math.max(1, Number(yearlyPlan?.interval_months ?? 12));
  const monthlyEquivalent = monthlyPlan && yearlyPlan && monthlyPlan.currency === yearlyPlan.currency
    ? planPrice(monthlyPlan) * yearlyMonths : 0;
  const yearlySavings = yearlyPlan && !playAvailable && monthlyEquivalent > 0
    ? Math.max(0, monthlyEquivalent - planPrice(yearlyPlan)) : 0;
  const refreshAccess = async () => {
    await queryClient.invalidateQueries({ queryKey: ["me"] });
    await me.refetch();
  };
  const purchase = useMutation({
    mutationFn: (sku: "saha_pro_aylik" | "saha_pro_yillik") => purchasePlayProduct(sku),
    onSuccess: async (result) => {
      await refreshAccess();
      setMessage(result.active ? "Google Play satın alımı doğrulandı. Premium erişimin etkin." : "Bu satın alım doğrulandı ancak şu anda etkin değil.");
      setErrorMessage("");
    },
    onError: (error: Error) => {
      if (error.name === "AbortError") return;
      setErrorMessage(error.message || "Satın alım tamamlanamadı.");
      setMessage("");
    },
  });
  const restore = useMutation({
    mutationFn: restorePlayPurchases,
    onSuccess: async (results) => {
      await refreshAccess();
      setMessage(results.some((result) => new Date(result.expiresAt ?? 0).getTime() > Date.now())
        ? "Satın alımların doğrulandı ve erişimin yenilendi."
        : "Etkin Google Play satın alımı bulunamadı.");
      setErrorMessage("");
    },
    onError: (error: Error) => { setErrorMessage(error.message || "Satın alımlar geri yüklenemedi."); setMessage(""); },
  });

  const formatPrice = (amount: number, currency: string) => new Intl.NumberFormat(getAppLocale(), { style: "currency", currency, minimumFractionDigits: 2 }).format(amount);
  const expiresAt = me.data?.premiumExpiresAt ? new Date(me.data.premiumExpiresAt) : null;
  const validExpiry = expiresAt && Number.isFinite(expiresAt.getTime()) && expiresAt.getTime() > Date.now();

  return <div className="mx-auto max-w-5xl space-y-6 pb-10 sm:space-y-8">
    <section className="relative isolate overflow-hidden rounded-[1.75rem] border border-primary/20 bg-card p-5 shadow-xl shadow-black/10 sm:p-8">
      <div aria-hidden="true" className="absolute -right-20 -top-24 -z-10 size-72 rounded-full bg-primary/15 blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-32 left-1/3 -z-10 size-64 rounded-full bg-emerald-400/10 blur-3xl" />
      <div className="grid items-center gap-7 lg:grid-cols-[1fr_auto]">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/[.08] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.12em] text-primary"><Sparkles className="size-3.5"/>{APP_NAME} Premium</span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">İşin, finansın ve planın tek yerde.</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">İhtiyacın olan araçları seç; ücretsiz planla başla, gelişmiş finans ve saha özelliklerini istediğin zaman aç.</p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-foreground/80"><span className="inline-flex items-center gap-1.5"><Check className="size-4 text-primary"/>Gelişmiş finans takibi</span><span className="inline-flex items-center gap-1.5"><Check className="size-4 text-primary"/>Taksit ve ödeme planları</span><span className="inline-flex items-center gap-1.5"><Check className="size-4 text-primary"/>İş araçları ve raporlar</span></div>
        </div>
        <a href="#available-plans" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:-translate-y-0.5 hover:shadow-primary/30">Planları karşılaştır<ArrowDown className="size-4"/></a>
      </div>
    </section>
    <section className="space-y-4" aria-labelledby="plan-sec-heading">
      <div id="available-plans" className="scroll-mt-24 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-primary">İhtiyacına göre seç</p><h2 id="plan-sec-heading" className="mt-1 text-2xl font-bold">Planını seç, kaldığın yerden devam et</h2></div><p className="text-xs text-muted-foreground">Ödeme Google Play üzerinden güvenli şekilde alınır.</p></div>
      {me.data?.hasFullAccess && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/[.06] p-4"><div className="flex items-center gap-3"><span className="rounded-xl bg-emerald-400/10 p-2 text-emerald-300"><Award className="size-5"/></span><div><p className="font-semibold text-emerald-200">Premium etkin</p><p className="text-xs text-muted-foreground">{validExpiry ? `Erişim bitişi: ${expiresAt.toLocaleDateString(getAppLocale())}` : "Hesabında Premium erişimi bulunuyor."}</p></div></div><span className="rounded-full border border-emerald-400/20 px-3 py-1 text-xs font-bold text-emerald-200">PRO</span></div>}
      {!playAvailable && playChecked && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/[.04] p-4"><div className="flex items-start gap-3"><span className="rounded-xl bg-primary/10 p-2 text-primary"><WalletCards className="size-5"/></span><div><p className="text-sm font-semibold">Satın alma Google Play’de tamamlanır</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Bu tarayıcı fiyatları ve özellikleri incelemek içindir. Abonelik satın almak için {APP_NAME} uygulamasını Play Store’dan aç.</p></div></div><Button asChild variant="outline" size="sm"><a href={PLAY_STORE_URL} target="_blank" rel="noreferrer">Google Play’i aç</a></Button></div>}
      {plans.isLoading && <div className="animate-pulse rounded-3xl border bg-card p-6 text-sm text-muted-foreground">Planlar yükleniyor…</div>}
      {plans.error && <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">Plan bilgisi yüklenemedi. Yenileyip tekrar deneyin.</div>}
      {plans.data && <div className="grid gap-3 md:grid-cols-3">{sortedPlans.map((plan) => {
        const premium = plan.plan_code !== "free";
        const sku = premium ? skuForPlan[plan.plan_code as keyof typeof skuForPlan] : undefined;
        const playProduct = sku ? productBySku.get(sku) : undefined;
        const campaign = premium && !playAvailable ? activeCampaigns(plan.plan_code).sort((a, b) => b.discount_percent - a.discount_percent)[0] : undefined;
        const regularAmount = Number(plan.amount);
        const amount = campaign ? Number((regularAmount * (100 - campaign.discount_percent) / 100).toFixed(2)) : regularAmount;
        const priceLabel = playAvailable
          ? playProduct ? playProduct.freeMonthTrial ? "1 ay ücretsiz" : new Intl.NumberFormat(getAppLocale(), { style: "currency", currency: playProduct.price.currency }).format(Number(playProduct.price.value)) : playChecked ? "Play fiyatı alınamadı" : "Fiyat yükleniyor…"
          : premium ? formatPrice(amount, plan.currency) : formatPrice(0, plan.currency);
        const isAnnual = plan.plan_code === "premium_annual";
        const priceEquivalent = isAnnual && !playAvailable ? amount / Math.max(1, Number(plan.interval_months)) : null;
        const isFeatured = isAnnual && yearlySavings > 0;
        return <article key={plan.plan_code} className={`relative flex flex-col overflow-hidden rounded-3xl border p-5 transition duration-200 ${isFeatured ? "border-primary/55 bg-gradient-to-b from-primary/[.09] via-card to-card shadow-xl shadow-primary/[.10] ring-1 ring-primary/20 md:-translate-y-1" : premium ? "border-border bg-card hover:border-primary/35" : "border-border/80 bg-card/60"}`}>
          {(isFeatured || isAnnual) && <span className={`absolute right-4 top-4 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-extrabold tracking-[.1em] ${isFeatured ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"}`}>{isFeatured ? <><Sparkles className="size-3"/>AVANTAJLI</> : "YILLIK"}</span>}
          <p className="text-sm font-bold">{plan.plan_code === "free" ? "Ücretsiz" : plan.plan_code === "premium_monthly" ? "Premium · Aylık" : "Premium · Yıllık"}</p>
          <p className="mt-1 text-xs text-muted-foreground">{plan.plan_code === "free" ? "Başlamak için gerekenler" : isAnnual ? "Yıl boyunca tüm araçlar" : playProduct?.freeMonthTrial ? "İlk ay ücretsiz, sonra aylık yenilenir" : "Dilediğin süre kullan"}</p>
          <div className="mt-5 min-h-[4.7rem]"><p className="text-3xl font-extrabold tabular-nums tracking-tight">{priceLabel}</p>
            {premium && <p className="mt-1 text-xs text-muted-foreground">{playAvailable ? `/${isAnnual ? "yıl" : "ay"} · Play Store fiyatı` : `/${isAnnual ? "yıl" : "ay"} · ${plan.interval_months} ay erişim`}</p>}
            {playAvailable && playProduct?.freeMonthTrial && plan.plan_code === "premium_monthly" && <div className="mt-3 space-y-1.5 rounded-xl border border-primary/20 bg-primary/[.05] p-3 text-xs leading-5"><p className="font-semibold text-foreground">Deneme bitişi: {oneMonthFromNow().toLocaleDateString(getAppLocale())}</p><p>Bu tarihte {new Intl.NumberFormat(getAppLocale(), { style: "currency", currency: playProduct.price.currency }).format(Number(playProduct.price.value))} / ay otomatik tahsil edilir. İptali Google Play aboneliklerinden yapabilirsin.</p><p className="text-muted-foreground">Denemeyi başlatırken Google Play ödeme yöntemi isteyebilir. Kart bilgilerin {APP_NAME} uygulamasına aktarılmaz.</p></div>}
            {isAnnual && !playAvailable && priceEquivalent !== null && <p className="mt-2 text-xs font-medium text-muted-foreground">{formatPrice(priceEquivalent, plan.currency)} / ay karşılığı</p>}
            {campaign && <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-300"><Sparkles className="size-3"/>{campaign.title} · %{campaign.discount_percent}{amount < regularAmount && <span className="ml-1 line-through opacity-70">{formatPrice(regularAmount, plan.currency)}</span>}</p>}
            {isAnnual && !playAvailable && yearlySavings > 0 && <p className="mt-2 text-xs font-semibold text-emerald-300">Aylık plana göre {formatPrice(yearlySavings, yearlyPlan!.currency)} daha avantajlı</p>}
          </div>
          <div className="my-4 h-px bg-border/70"/><p className="mb-2 text-[10px] font-bold uppercase tracking-[.12em] text-muted-foreground">Planda olanlar</p><ul className="flex-1 space-y-2.5">{plan.features.map((feature) => <li key={feature} className="flex gap-2 text-xs leading-5 text-muted-foreground"><Check className={`mt-0.5 size-3.5 shrink-0 ${premium ? "text-primary" : "text-emerald-400"}`}/><span>{feature}</span></li>)}</ul>
          {premium ? <div className="mt-5">{me.data?.hasFullAccess ? <div className="flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[.06] text-xs font-bold text-emerald-300"><CheckCircle2 className="size-4"/>Premium hesabında açık</div> : playAvailable ? <Button className={`h-11 w-full font-semibold ${isFeatured ? "shadow-lg shadow-primary/20" : ""}`} disabled={!playProduct || purchase.isPending} onClick={() => { setErrorMessage(""); setMessage(""); if (sku) purchase.mutate(sku); }}>
            {purchase.isPending && purchase.variables === sku ? <><LoaderCircle className="animate-spin"/>Google Play açılıyor…</> : <>{playProduct?.freeMonthTrial && plan.plan_code === "premium_monthly" ? "Ücretsiz denemeyi başlat" : "Google Play ile yükselt"}</>}
          </Button> : <Button asChild className="h-11 w-full" variant={isFeatured ? "default" : "outline"}><a href={PLAY_STORE_URL} target="_blank" rel="noreferrer">Play Store uygulamasını aç<ArrowDown className="size-4 rotate-[-45deg]"/></a></Button>}</div> : <div className="mt-5 flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-400/15 bg-emerald-400/[.05] text-xs font-semibold text-emerald-300"><CheckCircle2 className="size-4"/>Ücretsiz plan</div>}
        </article>;
      })}</div>}
    </section>

    <section className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/[.07] via-card to-card p-5 shadow-xl shadow-black/10 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-start gap-3"><span className="rounded-2xl bg-primary/10 p-3 text-primary"><ShieldCheck className="size-5"/></span><div><h2 className="text-lg font-bold">Güvenli ödeme, kolay yönetim</h2><p className="mt-1 max-w-xl text-sm text-muted-foreground">Satın alım Google Play üzerinden doğrulanır; kart bilgilerin {APP_NAME} uygulamasına aktarılmaz.</p></div></div><Button variant="outline" disabled={!playAvailable || restore.isPending} onClick={() => { setErrorMessage(""); setMessage(""); restore.mutate(); }}><RefreshCw className={`mr-2 size-4 ${restore.isPending ? "animate-spin" : ""}`}/>Satın Alımları Geri Yükle</Button></div>
      {restore.isPending && <p role="status" className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin"/>Google Play satın alımları doğrulanıyor…</p>}
      {message && <p role="status" className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[.06] p-3 text-sm text-emerald-200">{message}</p>}
      {errorMessage && <p role="alert" className="mt-4 rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm text-destructive">{errorMessage}</p>}
      {playAvailable && <p className="mt-4 text-[11px] text-muted-foreground">Fiyat ve para birimi Play Store ürün kataloğundan alınır. Sipariş token’ı sunucuda doğrulanmadan Premium açılmaz.</p>}
    </section>
    <p className="flex items-start gap-2 px-1 text-[11px] leading-5 text-muted-foreground"><CircleHelp className="mt-0.5 size-3.5 shrink-0"/>Abonelik yenileme, iptal ve ödeme geçmişini Google Play hesabındaki Ödemeler ve abonelikler bölümünden yönetebilirsin.</p>
  </div>;
}
