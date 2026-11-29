import { supabase } from "@/integrations/supabase/client";

export const GOOGLE_PLAY_BILLING_METHOD = "https://play.google.com/billing";
export const GOOGLE_PLAY_PRODUCTS = ["saha_pro_aylik", "saha_pro_yillik"] as const;
export type GooglePlayProductId = (typeof GOOGLE_PLAY_PRODUCTS)[number];

export type GooglePlayProduct = {
  itemId: GooglePlayProductId;
  title: string;
  description: string;
  price: { currency: string; value: number | string };
};

type GooglePlayPurchase = { itemId: string; purchaseToken: string };
type GooglePlayPaymentResponse = {
  details: { purchaseToken?: string; itemId?: string };
  complete: (result: "success" | "fail") => Promise<void>;
};
type GooglePlayService = {
  getDetails: (itemIds: string[]) => Promise<GooglePlayProduct[]>;
  listPurchases: () => Promise<GooglePlayPurchase[]>;
};
type GooglePlayPaymentRequest = {
  show: () => Promise<GooglePlayPaymentResponse>;
};
type GooglePlayWindow = Window & {
  getDigitalGoodsService?: (method: string) => Promise<GooglePlayService>;
  PaymentRequest?: new (
    methods: { supportedMethods: string; data: { sku: string } }[],
    details: { total: { label: string; amount: { currency: string; value: string } } },
  ) => GooglePlayPaymentRequest;
};

let servicePromise: Promise<GooglePlayService> | null = null;

async function getService(): Promise<GooglePlayService> {
  const target = window as GooglePlayWindow;
  if (!target.getDigitalGoodsService || !target.PaymentRequest) {
    throw new Error("Google Play satın alımı yalnızca Play Store üzerinden yüklenen Android uygulamasında kullanılabilir.");
  }
  servicePromise ??= target.getDigitalGoodsService(GOOGLE_PLAY_BILLING_METHOD);
  try {
    return await servicePromise;
  } catch (error) {
    servicePromise = null;
    throw error;
  }
}

export async function isGooglePlayBillingAvailable(): Promise<boolean> {
  try {
    await getService();
    return true;
  } catch {
    return false;
  }
}

export async function getGooglePlayProducts(): Promise<GooglePlayProduct[]> {
  const service = await getService();
  return service.getDetails([...GOOGLE_PLAY_PRODUCTS]);
}

async function verifyOnServer(purchaseToken: string, productId: string) {
  const { data, error } = await supabase.functions.invoke("verify-google-play-purchase", {
    body: { purchaseToken, productId },
  });
  if (error) throw new Error(error.message || "Google Play satın alımı doğrulanamadı.");
  if (!data?.verified) throw new Error("Google Play satın alımı doğrulanamadı.");
  return data as { verified: true; active: boolean; expiresAt: string | null };
}

export async function purchasePlayProduct(productId: GooglePlayProductId) {
  if (!GOOGLE_PLAY_PRODUCTS.includes(productId)) throw new Error("Geçersiz Google Play ürünü.");
  const target = window as GooglePlayWindow;
  const PaymentRequestCtor = target.PaymentRequest;
  if (!PaymentRequestCtor) throw new Error("Google Play ödeme penceresi bu cihazda kullanılamıyor.");
  const service = await getService();
  const [product] = await service.getDetails([productId]);
  if (!product) throw new Error("Ürün Google Play Console'da bulunamadı.");

  const request = new PaymentRequestCtor([
    { supportedMethods: GOOGLE_PLAY_BILLING_METHOD, data: { sku: productId } },
  ], {
    total: { label: product.title, amount: { currency: product.price.currency, value: String(product.price.value) } },
  });
  const response = await request.show();
  let completed = false;
  try {
    const purchaseToken = response.details.purchaseToken;
    if (!purchaseToken) throw new Error("Google Play satın alma belirteci döndürmedi.");
    const verified = await verifyOnServer(purchaseToken, productId);
    if (!verified.active) throw new Error("Google Play aboneliği etkinleşmedi. Ödeme durumunu Play Store'da kontrol edin.");
    await response.complete("success");
    completed = true;
    return verified;
  } catch (error) {
    if (!completed) await response.complete("fail").catch(() => undefined);
    throw error;
  }
}

export async function restorePlayPurchases() {
  const service = await getService();
  const purchases = await service.listPurchases();
  const results = [];
  for (const purchase of purchases) {
    if (!GOOGLE_PLAY_PRODUCTS.includes(purchase.itemId as GooglePlayProductId) || !purchase.purchaseToken) continue;
    results.push(await verifyOnServer(purchase.purchaseToken, purchase.itemId));
  }
  return results;
}
