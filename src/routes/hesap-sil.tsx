import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { APP_NAME, SUPPORT_EMAIL } from "@/config/app";
import { supabase } from "@/integrations/supabase/client";
import { clearClientStorage } from "@/lib/security/appGuard";
import { useMe } from "@/hooks/use-me";
import { deleteMyAccount } from "@/lib/account.functions";
import { clear } from "idb-keyval";
import { Preferences } from "@capacitor/preferences";
import { clearBankKeyCache } from "@/lib/bank";

export const Route = createFileRoute("/hesap-sil")({
  head: () => ({ meta: [{ title: `Hesap silme — ${APP_NAME}` }], links: [{ rel: "canonical", href: "https://workorapp.com/hesap-sil" }] }),
  component: AccountDeletionPage,
});

function AccountDeletionPage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [confirmation, setConfirmation] = useState("");
  const deletion = useMutation({
    mutationFn: () => deleteMyAccount(),
    onSuccess: async () => {
      await supabase.auth.signOut({ scope: "local" });
      queryClient.clear();
      clearBankKeyCache(me.data?.id);
      try { localStorage.clear(); } catch { /* Storage can be unavailable. */ }
      await Promise.allSettled([clear(), Preferences.clear()]);
      clearClientStorage();
      await navigate({ to: "/auth" });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl items-center px-4 py-10 text-foreground">
      <section className="w-full space-y-5 rounded-3xl border bg-card p-6 sm:p-9">
        <p className="text-sm font-semibold text-primary">Hesap ve veri silme</p>
        <h1 className="text-2xl font-bold">{APP_NAME} hesabını sil</h1>
        <p className="text-sm leading-6 text-muted-foreground">Bu işlem hesabı kalıcı olarak siler ve geri alınamaz. Devam etmeden önce dışa aktarmanız gereken kayıtları indirin. Paylaşılan iş kayıtları ve mevzuat gereği saklanması gereken kayıtlar, uygulanabilir yükümlülükler ölçüsünde tutulabilir.</p>
        <div className="rounded-2xl border border-primary/20 bg-primary/[.04] p-4 text-sm leading-6 text-muted-foreground"><p className="font-semibold text-foreground">Google Play aboneliğiniz varsa</p><p className="mt-1">Hesabı silmek veya uygulamayı kaldırmak Google Play aboneliğini otomatik iptal etmeyebilir. Yeni dönem ücretlendirmesini önlemek için önce <a className="font-medium text-primary underline" href="https://play.google.com/store/account/subscriptions" target="_blank" rel="noreferrer">Google Play aboneliklerinizi</a> ayrıca iptal edin. İptal ve iade koşulları Google Play tarafından yönetilir.</p></div>
        {me.data?.id ? (
          <div className="space-y-3 border-t pt-4">
            <label htmlFor="delete-confirm" className="block text-sm">Onaylamak için <strong>SİL</strong> yazın.</label>
            <input id="delete-confirm" autoComplete="off" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="h-11 w-full rounded-xl border bg-background px-3" />
            <Button variant="destructive" disabled={confirmation.trim().toLocaleUpperCase("tr-TR") !== "SİL" || deletion.isPending} onClick={() => deletion.mutate()}>{deletion.isPending ? "Hesap siliniyor…" : "Hesabımı kalıcı olarak sil"}</Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Anında silmek için <Link to="/auth" className="text-primary underline">hesabınıza giriş yapın</Link>.</p>
        )}
        <section className="space-y-2 rounded-2xl border p-4 text-sm text-muted-foreground">
          <h2 className="font-semibold text-foreground">Giriş yapamıyor musunuz?</h2>
          <p>Kayıtlı e-posta adresinizden silme talebi gönderin. Kimliğiniz doğrulandıktan sonra hesap ve ilişkili kayıtlar silinir; yasal zorunluluklar kapsamındaki kayıtlar gerekli süre boyunca saklanabilir. Talebinizin durumu e-posta ile bildirilir.</p>
          <a className="inline-flex min-h-11 items-center font-medium text-primary underline" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Hesap ve veri silme talebi")}`}>Kayıtlı e-postayla silme talebi gönder</a>
        </section>
        <nav className="flex gap-4 border-t pt-4 text-sm"><Link to="/gizlilik" className="text-primary underline">Gizlilik politikası</Link><Link to="/kullanim-sartlari" className="text-primary underline">Kullanım koşulları</Link></nav>
      </section>
    </main>
  );
}
