import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LEGAL_DOCUMENTS, LEGAL_VERSION } from "@/lib/legal-documents";
import { getLegalHistory, type OptionalPurpose } from "@/lib/legal-consent";
import { useLegalPreferences } from "@/lib/legal-preferences";
import { userCacheKey } from "@/lib/security/appGuard";
import { RevocationPendingError } from "@/lib/legal-revocations";

export function LegalPreferencesPanel() {
  const { status, userId, setPreference, pendingRevocations } = useLegalPreferences();
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof getLegalHistory>> | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  async function change(purpose: OptionalPurpose, enabled: boolean) {
    setBusy(true);
    if (purpose === "analytics" && !enabled) {
      try { localStorage.removeItem(userCacheKey(userId, "usage")); localStorage.removeItem(`saha-usage:${userId}`); localStorage.removeItem("saha-usage-tracking-enabled"); } catch { /* Storage may be unavailable. */ }
    }
    try {
      await setPreference(purpose, enabled);
      setHistory(null);
      toast.success(enabled ? "Tercih kaydedildi." : "İzin geri alındı.");
    } catch (error) { toast.error(error instanceof RevocationPendingError ? error.message : "Tercih kaydedilemedi. Bağlantını kontrol edip tekrar dene."); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (!historyOpen || history) return;
    let active = true;
    setHistoryError(false);
    void getLegalHistory().then((rows) => { if (active) setHistory(rows); }).catch(() => { if (active) setHistoryError(true); });
    return () => { active = false; };
  }, [historyOpen, history]);
  return <section className="space-y-4 rounded-2xl border bg-card p-4">
    <div><h2 className="font-semibold">Gizlilik ve izin tercihleri</h2><p className="mt-1 text-xs text-muted-foreground">İsteğe bağlı tercihler ayrı ayrı kaydedilir ve geri alınabilir.</p></div>
    <Link to="/gizlilik" className="text-sm font-medium text-primary underline">Gizlilik metni ve çerezler</Link>
    {(["analytics", "gemini"] as const).map((purpose) => <div key={purpose} className="space-y-2 rounded-xl border p-3">
      <h3 className="font-medium">{LEGAL_DOCUMENTS[purpose].tr.title}</h3>
      <p className="text-sm text-muted-foreground">{LEGAL_DOCUMENTS[purpose].tr.sections[0][1][0]}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={status[purpose] ? "secondary" : "outline"} disabled={busy || status[purpose] || pendingRevocations.includes(purpose)} onClick={() => void change(purpose, true)}>İzin ver</Button>
        <Button type="button" variant={status[purpose] ? "outline" : "secondary"} disabled={busy} onClick={() => void change(purpose, false)}>{pendingRevocations.includes(purpose) ? "Geri almayı gönder" : "İzni geri al"}</Button>
      </div>
      <p className="text-xs text-muted-foreground">{pendingRevocations.includes(purpose) ? "Bu cihazda kapalı · sunucuya iletilmeyi bekliyor" : status[purpose] ? "Açık" : "Kapalı"}</p>
    </div>)}
    <details onToggle={(e) => setHistoryOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer text-sm font-semibold">Onay geçmişim · {LEGAL_VERSION}</summary>
      {historyError ? <p role="alert" className="mt-2 text-sm text-destructive">Geçmiş yüklenemedi. Bölümü kapatıp tekrar açın.</p> :
        history ? <ul className="mt-2 space-y-1 text-xs text-muted-foreground">{history.map((row, index) => <li key={index}>{row.document_key} · {row.action} · {row.version} · {new Date(row.recorded_at).toLocaleString("tr-TR")}</li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">Yükleniyor…</p>}
    </details>
  </section>;
}
