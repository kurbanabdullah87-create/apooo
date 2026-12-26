import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { backend, publicShare, tokenSchema } from "@/core/sharing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatTL } from "@/lib/finance";
import { useLanguage } from "@/lib/language";

const snapshot = z.object({
  title: z.string().nullable(), customer: z.string().nullable(),
  items: z.array(z.object({ description: z.string().nullable(), quantity: z.number().nullable(), unitPrice: z.number().nullable() })),
  total: z.number().nullable(), valid_until: z.string().nullable(),
  decision: z.enum(["approved","rejected"]).nullable(), expires: z.string(),
});
type Share = { id: string; token: string; decision: "approved" | "rejected" | null; responder: string | null; revoked: boolean; expires_at: string };

export function OfferShareControls({ offerId, apply }: { offerId: string; apply: (approved: boolean) => void }) {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const key = ["offer-shares", offerId];
  const shares = useQuery({ queryKey: key, retry: false, queryFn: async () => {
    const { data, error } = await backend.from("customer_offer_shares").select("id,token,decision,responder,revoked,expires_at").eq("offer_id",offerId).order("created_at",{ascending:false});
    if (error) throw error;
    return data as Share[];
  }});
  const action = useMutation({ mutationFn: async ({ fn, value }: { fn: string; value: string }) => {
    const { data, error } = await backend.rpc(fn, fn === "publish_customer_offer" ? { offer: value } : { link: value });
    if (error) throw error;
    return data as unknown;
  }, onSuccess: () => { void qc.invalidateQueries({queryKey:key}); }, onError: () => toast.error(t("Teklif bağlantısı işlemi tamamlanamadı.")) });
  const [url, setUrl] = useState("");
  async function publish() {
    try {
      const id = z.string().uuid().parse(await action.mutateAsync({fn:"publish_customer_offer",value:offerId}));
      const { data, error } = await backend.from("customer_offer_shares").select("share_secret").eq("token", id).single();
      if (error) throw error;
      const token = tokenSchema.parse(data.share_secret);
      setUrl(window.location.origin + "/paylasim#offer-" + token);
    } catch { /* Bildirim işlem tarafından gösterilir. */ }
  }
  return <details className="w-full rounded-xl border p-2 text-sm">
    <summary className="cursor-pointer text-primary">{t("Müşteri onay bağlantısı")}</summary>
    <div className="mt-2 space-y-2">
      <Button type="button" size="sm" disabled={action.isPending} onClick={() => void publish()}>{t("Onay bağlantısı oluştur")}</Button>
      {url && <Input readOnly value={url} onFocus={e => e.currentTarget.select()} aria-label={t("Onay bağlantısı")} />}
      {shares.isError && <p role="alert">{t("Bağlantılar yüklenemedi.")}</p>}
      {shares.data?.map(s => <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-2">
        <span>{s.revoked ? t("İptal") : s.decision ? (s.decision === "approved" ? t("Onaylandı") : t("Reddedildi")) : t("Yanıt bekleniyor")} · {s.responder || new Date(s.expires_at).toLocaleDateString("tr-TR")}</span>
        {!s.revoked && s.decision && <Button size="sm" variant="outline" onClick={() => apply(s.decision === "approved")}>{t("Duruma işle")}</Button>}
        {!s.revoked && <Button size="sm" variant="ghost" disabled={action.isPending} onClick={() => void action.mutateAsync({fn:"revoke_customer_offer",value:s.token}).then(() => setUrl("")).catch(() => {})}>{t("Bağlantıyı iptal et")}</Button>}
      </div>)}
    </div>
  </details>;
}

export function PublicOffer({ token }: { token: string }) {
  const [signer, setSigner] = useState("");
  const [busy, setBusy] = useState(false);
  const query = useQuery({ queryKey: ["public-offer",token], gcTime:0, retry:false, queryFn: async () => {
    return snapshot.parse(await publicShare("offer_open", token));
  }});
  async function decide(choice: "approved" | "rejected") {
    if (!signer.trim()) return;
    setBusy(true);
    try {
      const data = await publicShare("offer_decide", token, {choice, signer:signer.trim()});
      if (data !== true) throw Error();
      await query.refetch();
    } catch { toast.error("Yanıt kaydedilemedi veya bağlantının süresi doldu."); }
    finally { setBusy(false); }
  }
  const s = query.data;
  return <main className="mx-auto max-w-lg p-5"><article className="mt-12 space-y-4 rounded-3xl border bg-card p-6">
    {query.isLoading ? <progress /> : !s || query.isError ? <p>Bağlantı kullanılamıyor veya süresi doldu.</p> : <>
      <p className="text-sm text-primary">Müşteri teklif onayı</p><h1 className="text-2xl font-bold">{s.title}</h1><p>{s.customer}</p>
      <ul className="divide-y">{s.items.map((i,n) => <li key={n} className="flex justify-between gap-2 py-2"><span>{i.description} · {i.quantity}</span><strong>{formatTL((i.quantity || 0)*(i.unitPrice || 0))}</strong></li>)}</ul>
      <p className="font-semibold">Toplam · {formatTL(s.total || 0)}</p><p className="text-sm">Geçerlilik · {s.valid_until}</p>
      {s.decision ? <p role="status">{s.decision === "approved" ? "Teklif onaylandı." : "Teklif reddedildi."}</p> : <>
        <label className="grid gap-1 text-sm">Yanıt veren ad soyad<Input value={signer} maxLength={160} onChange={e => setSigner(e.target.value)} /></label>
        <div className="flex gap-2"><Button disabled={!signer.trim() || busy} onClick={() => void decide("approved")}>Onayla</Button>
        <Button variant="outline" disabled={!signer.trim() || busy} onClick={() => void decide("rejected")}>Reddet</Button></div>
      </>}
    </>}
  </article></main>;
}
