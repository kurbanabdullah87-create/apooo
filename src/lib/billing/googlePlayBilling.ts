import { Capacitor } from "@capacitor/core";
import { NativePurchases, PURCHASE_TYPE } from "@capgo/native-purchases";
import { supabase } from "@/integrations/supabase/client";

export const GOOGLE_PLAY_PRODUCTS = ["saha_pro_aylik", "saha_pro_yillik"] as const;
export type GooglePlayProductId = (typeof GOOGLE_PLAY_PRODUCTS)[number];
export type GooglePlayProduct = {
  itemId: GooglePlayProductId;
  title: string;
  description: string;
  price: { currency: string; value: number };
  freeMonthTrial: boolean;
};
type DigitalGoodsItem = {
  itemId: string;
  title: string;
  description?: string;
  price: { currency: string; value: number | string };
  freeTrialPeriod?: string;
  introductoryPrice?: { currency: string; value: number | string };
  introductoryPricePeriod?: string;
};
type DigitalGoodsPurchase = { itemId: string; purchaseToken: string };
type DigitalGoodsService = {
  getDetails(itemIds: string[]): Promise<DigitalGoodsItem[]>;
  listPurchases(): Promise<DigitalGoodsPurchase[]>;
};
declare global {
  interface Window {
    getDigitalGoodsService?: (provider: string) => Promise<DigitalGoodsService | null>;
  }
}
const PLAY_BILLING_METHOD = "https://play.google.com/billing";
type NativeProduct = {
  identifier: string;
  planIdentifier?: string;
  offerId?: string | null;
  offerToken?: string;
  title: string;
  description: string;
  price: number;
  currencyCode: string;
  introductoryPrice?: { price: number; subscriptionPeriod?: { numberOfUnits: number; unitString?: string } } | null;
};

function hasOneMonthFreeTrial(product: NativeProduct) {
  const period = product.introductoryPrice?.subscriptionPeriod;
  return Number(product.introductoryPrice?.price) === 0
    && period?.unitString === "month"
    && Number(period.numberOfUnits) === 1
    && Boolean(product.offerToken);
}

export async function isGooglePlayBillingAvailable(): Promise<boolean> {
  if (typeof window !== "undefined" && window.getDigitalGoodsService) {
    try { if (await window.getDigitalGoodsService(PLAY_BILLING_METHOD)) return true; }
    catch { /* The API exists only when the trusted Play billing provider is available. */ }
  }
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return false;
  try { return (await NativePurchases.isBillingSupported()).isBillingSupported; }
  catch { return false; }
}

async function getDigitalGoodsService() {
  if (typeof window === "undefined" || !window.getDigitalGoodsService) return null;
  try { return await window.getDigitalGoodsService(PLAY_BILLING_METHOD); }
  catch { return null; }
}

async function nativeProducts(productIds: readonly GooglePlayProductId[]) {
  const response = await NativePurchases.getProducts({
    productIdentifiers: [...productIds],
    productType: PURCHASE_TYPE.SUBS,
  });
  return response.products as NativeProduct[];
}

export async function getGooglePlayProducts(): Promise<GooglePlayProduct[]> {
  const webService = await getDigitalGoodsService();
  if (webService) {
    const products = await webService.getDetails([...GOOGLE_PLAY_PRODUCTS]);
    return products.flatMap((product) => {
      if (!GOOGLE_PLAY_PRODUCTS.includes(product.itemId as GooglePlayProductId)) return [];
      const value = Number(product.price.value);
      const currency = product.price.currency;
      if (!Number.isFinite(value) || value <= 0 || !/^[A-Z]{3}$/.test(currency)) return [];
      const freeMonthTrial = product.itemId === "saha_pro_aylik"
        && (product.freeTrialPeriod === "P1M" || (Number(product.introductoryPrice?.value) === 0 && product.introductoryPricePeriod === "P1M"));
      return [{ itemId: product.itemId as GooglePlayProductId, title: product.title, description: product.description ?? "", price: { currency, value }, freeMonthTrial }];
    });
  }
  if (!await isGooglePlayBillingAvailable()) throw new Error("Google Play ödeme hizmeti bu Android cihazında kullanılamıyor.");
  const products = await nativeProducts(GOOGLE_PLAY_PRODUCTS);
  const byId = new Map<GooglePlayProductId, GooglePlayProduct>();
  for (const product of products) {
    const itemId = product.planIdentifier ?? product.identifier;
    if (!GOOGLE_PLAY_PRODUCTS.includes(itemId as GooglePlayProductId)) continue;
    const id = itemId as GooglePlayProductId;
    const freeMonthTrial = id === "saha_pro_aylik" && hasOneMonthFreeTrial(product);
    const existing = byId.get(id);
    if (existing && (!freeMonthTrial || existing.freeMonthTrial)) continue;
    byId.set(id, {
      itemId: id,
      title: product.title,
      description: product.description,
      price: { currency: product.currencyCode, value: Number(product.price) },
      freeMonthTrial,
    });
  }
  return [...byId.values()];
}

async function verifyOnServer(purchaseToken: string, productId: GooglePlayProductId) {
  const { data, error } = await supabase.functions.invoke("verify-google-play-purchase", {
    body: { purchaseToken, productId },
  });
  if (error) throw new Error(error.message || "Google Play satın alımı doğrulanamadı.");
  if (!data?.verified) throw new Error("Google Play satın alımı doğrulanamadı.");
  return data as { verified: true; active: boolean; expiresAt: string | null };
}

export async function purchasePlayProduct(productId: GooglePlayProductId) {
  if (!GOOGLE_PLAY_PRODUCTS.includes(productId)) throw new Error("Geçersiz Google Play ürünü.");
  const webService = await getDigitalGoodsService();
  if (webService) {
    if (!("PaymentRequest" in window)) throw new Error("Bu uygulama ortamında Google Play ödeme ekranı açılamıyor.");
    const product = (await webService.getDetails([productId])).find((item) => item.itemId === productId);
    if (!product) throw new Error("Bu abonelik Google Play kataloğunda bulunamadı.");
    const request = new PaymentRequest(
      [{ supportedMethods: PLAY_BILLING_METHOD, data: { sku: productId } }],
      { total: { label: product.title || "Premium", amount: { currency: product.price.currency, value: String(product.price.value) } } },
    );
    const response = await request.show();
    const purchaseToken = (response.details as { purchaseToken?: unknown } | null)?.purchaseToken;
    if (typeof purchaseToken !== "string" || !purchaseToken) {
      await response.complete("fail");
      throw new Error("Google Play satın alma doğrulama bilgisi alınamadı.");
    }
    try {
      const verified = await verifyOnServer(purchaseToken, productId);
      await response.complete(verified.active ? "success" : "fail");
      if (!verified.active) throw new Error("Google Play aboneliği etkinleşmedi.");
      return verified;
    } catch (error) {
      await response.complete("fail").catch(() => undefined);
      throw error;
    }
  }
  if (!await isGooglePlayBillingAvailable()) throw new Error("Google Play satın alımları yalnızca Play Store Android uygulamasında kullanılabilir.");
  const products = await nativeProducts([productId]);
  const product = productId === "saha_pro_aylik"
    ? products.find((item) => (item.planIdentifier ?? item.identifier) === productId && hasOneMonthFreeTrial(item))
      ?? products.find((item) => (item.planIdentifier ?? item.identifier) === productId && !item.offerId)
    : products.find((item) => (item.planIdentifier ?? item.identifier) === productId && !item.offerId);
  if (!product) throw new Error("Abonelik Google Play ürün kataloğunda bulunamadı.");
  const transaction = await NativePurchases.purchaseProduct({
    productIdentifier: productId,
    productType: PURCHASE_TYPE.SUBS,
    planIdentifier: product.identifier,
    autoAcknowledgePurchases: false,
    ...(product.offerToken ? { offerToken: product.offerToken } : {}),
  });
  if (!transaction.purchaseToken) throw new Error("Google Play doğrulama anahtarı alınamadı.");
  const verified = await verifyOnServer(transaction.purchaseToken, productId);
  if (!verified.active) throw new Error("Google Play aboneliği etkinleşmedi. Ödeme durumunu Play Store'da kontrol edin.");
  return verified;
}

export async function restorePlayPurchases() {
  const webService = await getDigitalGoodsService();
  if (webService) {
    const purchases = await webService.listPurchases();
    const results = [];
    for (const purchase of purchases) {
      const productId = purchase.itemId as GooglePlayProductId;
      if (!GOOGLE_PLAY_PRODUCTS.includes(productId) || !purchase.purchaseToken) continue;
      results.push(await verifyOnServer(purchase.purchaseToken, productId));
    }
    return results;
  }
  if (!await isGooglePlayBillingAvailable()) throw new Error("Google Play satın alımları bu cihazda kullanılamıyor.");
  await NativePurchases.restorePurchases();
  const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.SUBS });
  const results = [];
  for (const purchase of purchases) {
    const productId = purchase.productIdentifier as GooglePlayProductId;
    if (!GOOGLE_PLAY_PRODUCTS.includes(productId) || !purchase.purchaseToken) continue;
    results.push(await verifyOnServer(purchase.purchaseToken, productId));
  }
  return results;
}
