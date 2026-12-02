import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

function preferenceKey(userId: string) {
  return `yevmiye-payment-thanks:${userId}`;
}

export function paymentThanksEnabled(userId: string) {
  try { return localStorage.getItem(preferenceKey(userId)) !== "false"; } catch { return true; }
}

export function setPaymentThanksEnabled(userId: string, enabled: boolean) {
  try { localStorage.setItem(preferenceKey(userId), String(enabled)); } catch { /* Preference is optional; do not affect payment flow. */ }
}

export async function sendPaymentThanksIfEnabled(userId: string, transactionId: string) {
  if (!paymentThanksEnabled(userId)) return;
  try {
    const { data, error } = await supabase.functions.invoke<{ sent?: boolean; skipped?: boolean }>("send-payment-thanks", { body: { transactionId } });
    if (error) return;
    if (data?.sent) toast.success("Teşekkür maili müşteriye gönderildi");
  } catch { /* Email is best-effort and never blocks the saved payment. */ }
}
