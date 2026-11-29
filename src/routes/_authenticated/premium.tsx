import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Award, Check, CheckCircle2, LoaderCircle, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { getGooglePlayProducts, isGooglePlayBillingAvailable, purchasePlayProduct, restorePlayPurchases, type GooglePlayProduct } from "@/lib/billing/googlePlayBilling";
import { pageHead } from "@/lib/work";

export const Route = createFileRoute("/_authenticated/premium")({
  head: () => pageHead("Planlar", "Saha ücretsiz ve Premium planlarını karşılaştırın."),
  component: PremiumPage,
});

const skuForPlan = { premium_monthly: "saha_pro_aylik", premium_annual: "saha_pro_yillik" } as const;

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

  const formatPrice = (amount: number, currency: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency, minimumFractionDigits: 2 }).format(amount);
  const expiresAt = me.data?.premiumExpiresAt ? new Date(me.data.premiumExpiresAt) : null;
  const validExpiry = expiresAt && Number.isFinite(expiresAt.getTime()) && expiresAt.getTime() > Date.now();

  return <div className="mx-auto max-w-5xl space-y-6 pb-10 sm:space-y-8">
    <section className="space-y-4" aria-labelledby="plan-sec-heading">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-primary">Plan karşılaştırması</p><h2 id="plan-sec-heading" className="mt-1 text-2xl font-bold">Sana uygun planı seç</h2></div><p className="text-xs text-muted-foreground">Güvenli satın alım Google Play üzerinden yapılır.</p></div>
      {me.data?.hasFullAccess && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/[.06] p-4"><div className="flex items-center gap-3"><span className="rounded-xl bg-emerald-400/10 p-2 text-emerald-300"><Award className="size-5"/></span><div><p className="font-semibold text-emerald-200">Premium etkin</p><p className="text-xs text-muted-foreground">{validExpiry ? `Erişim bitişi: ${expiresAt.toLocaleDateString("tr-TR")}` : "Hesabında Premium erişimi bulunuyor."}</p></div></div><span className="rounded-full border border-emerald-400/20 px-3 py-1 text-xs font-bold text-emerald-200">PRO</span></div>}
      {!playAvailable && playChecked && <div className="rounded-2xl border bg-card/60 p-4 text-sm text-muted-foreground">Google Play satın alımı, uygulama Play Store üzerinden yüklenip açıldığında kullanılabilir. Web tarayıcısında ödeme alınmaz.</div>}
      {plans.isLoading && <div className="animate-pulse rounded-3xl border bg-card p-6 text-sm text-muted-foreground">Planlar yükleniyor…</div>}
      {plans.error && <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">Plan bilgisi yüklenemedi. Yenileyip tekrar deneyin.</div>}
      {plans.data && <div className="grid gap-3 md:grid-cols-3">{sortedPlans.map((plan) => {
        const premium = plan.plan_code !== "free";
        const sku = premium ? skuForPlan[plan.plan_code as keyof typeof skuForPlan] : undefined;
        const playProduct = sku ? productBySku.get(sku) : undefined;
        const campaign = premium ? activeCampaigns(plan.plan_code).sort((a, b) => b.discount_percent - a.discount_percent)[0] : undefined;
        const priceLabel = playAvailable
          ? playProduct ? new Intl.NumberFormat("tr-TR", { style: "currency", currency: playProduct.price.currency }).format(Number(playProduct.price.value)) : playChecked ? "Play fiyatı alınamadı" : "Fiyat yükleniyor…"
          : premium ? formatPrice(Number(plan.amount), plan.currency) : formatPrice(0, plan.currency);
        return <article key={plan.plan_code} className={`relative flex flex-col overflow-hidden rounded-3xl border p-5 ${premium ? "border-primary/30 bg-card" : "border-border/80 bg-card/60"}`}>
          {plan.plan_code === "premium_annual" && <span className="absolute right-4 top-4 rounded-full bg-primary/10 px-2.5 py-1 text-[9px] font-extrabold tracking-[.12em] text-primary">YILLIK</span>}
          <p className="text-sm font-bold">{plan.plan_code === "free" ? "Ücretsiz" : plan.plan_code === "premium_monthly" ? "Premium · Aylık" : "Premium · Yıllık"}</p>
          <p className="mt-4 min-h-[2.5rem] text-3xl font-extrabold tabular-nums tracking-tight">{priceLabel}</p>
          {premium && <p className="mt-1 text-xs text-muted-foreground">/{plan.plan_code === "premium_monthly" ? "ay" : "yıl"} · {plan.interval_months} ay erişim</p>}
          {campaign && !playAvailable && <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-300"><Sparkles className="size-3"/>{campaign.title} · %{campaign.discount_percent}</p>}
          <div className="my-4 h-px bg-border/70"/><ul className="flex-1 space-y-2.5">{plan.features.map((feature) => <li key={feature} className="flex gap-2 text-xs leading-5 text-muted-foreground"><Check className={`mt-0.5 size-3.5 shrink-0 ${premium ? "text-primary" : "text-emerald-400"}`}/><span>{feature}</span></li>)}</ul>
          {premium ? <Button className="mt-5 w-full" disabled={!playAvailable || !playProduct || purchase.isPending || Boolean(me.data?.hasFullAccess)} onClick={() => { setErrorMessage(""); setMessage(""); if (sku) purchase.mutate(sku); }}>
            {me.data?.hasFullAccess ? <><CheckCircle2/>Premium etkin</> : purchase.isPending && purchase.variables === sku ? <><LoaderCircle className="animate-spin"/>Google Play açılıyor…</> : <>Google Play ile Hemen Yükselt</>}
          </Button> : <div className="mt-5 flex h-10 items-center justify-center gap-2 rounded-xl border border-emerald-400/15 bg-emerald-400/[.05] text-xs font-semibold text-emerald-300"><CheckCircle2 className="size-4"/>Ücretsiz plan</div>}
        </article>;
      })}</div>}
    </section>

    <section className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/[.07] via-card to-card p-5 shadow-xl shadow-black/10 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-start gap-3"><span className="rounded-2xl bg-primary/10 p-3 text-primary"><ShieldCheck className="size-5"/></span><div><h2 className="text-lg font-bold">Google Play abonelik yönetimi</h2><p className="mt-1 max-w-xl text-sm text-muted-foreground">Satın alım Google Play tarafından doğrulanır. Kart bilgilerin bu uygulamaya aktarılmaz.</p></div></div><Button variant="outline" disabled={!playAvailable || restore.isPending} onClick={() => { setErrorMessage(""); setMessage(""); restore.mutate(); }}><RefreshCw className={`mr-2 size-4 ${restore.isPending ? "animate-spin" : ""}`}/>Satın Alımları Geri Yükle</Button></div>
      {restore.isPending && <p role="status" className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin"/>Google Play satın alımları doğrulanıyor…</p>}
      {message && <p role="status" className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[.06] p-3 text-sm text-emerald-200">{message}</p>}
      {errorMessage && <p role="alert" className="mt-4 rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm text-destructive">{errorMessage}</p>}
      {playAvailable && <p className="mt-4 text-[11px] text-muted-foreground">Fiyat ve para birimi Play Store ürün kataloğundan alınır. Sipariş token’ı sunucuda doğrulanmadan Premium açılmaz.</p>}
    </section>
  </div>;
}
