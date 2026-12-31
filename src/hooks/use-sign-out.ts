import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clearClientStorage } from "@/lib/security/appGuard";
import { clearBankKeyCache } from "@/lib/bank";

export function useSignOut() {
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const router = useRouter();
  async function signOut() {
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      clearClientStorage();
      clearBankKeyCache(data.session?.user.id);
      qc.clear();
      // Keep encrypted offline queues and failed records on the device for the same account.
      await router.navigate({ to: "/auth", replace: true });
    } catch {
      toast.error("Çıkış yapılamadı. Bağlantınızı kontrol edip yeniden deneyin.");
    } finally { setBusy(false); }
  }
  return { signOut, busy };
}
