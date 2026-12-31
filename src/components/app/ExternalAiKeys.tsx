import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
type ApiKey = { id: string; label: string; prefix: string; created_at: string; revoked_at: string | null; last_used_at: string | null };
type Result = { keys?: ApiKey[]; key?: string };
export function ExternalAiKeys() {
const [userId, setUserId] = useState<string | null>(null); useEffect(() => { const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null)); return () => subscription.unsubscribe(); }, []);
return userId ? <KeyPanel key={userId} /> : null;
}
function KeyPanel() {
const [keys, setKeys] = useState<ApiKey[]>([]);
const [label, setLabel] = useState("Skydive");
const [secret, setSecret] = useState("");
const [error, setError] = useState("");
const [busy, setBusy] = useState(false);
async function load() {
const result = await supabase.functions.invoke<Result>("external-ai-keys", { body: { action: "list" } });
if (result.error || !result.data?.keys) setError("Anahtarlar yüklenemedi.");
else setKeys(result.data.keys);
}
useEffect(() => { void load(); }, []);
async function change(action: "create" | "rotate" | "revoke", id?: string) {
setBusy(true); setError(""); setSecret("");
const result = await supabase.functions.invoke("external-ai-keys", { body: { action, label, id } });
if (result.error || result.data?.error) setError("İşlem tamamlanamadı.");
else { if (result.data?.key) setSecret(result.data.key); await load(); }
setBusy(false);
}
return (
<section className="space-y-4 rounded-xl border p-4"><div><h2 className="font-semibold">Harici AI API anahtarları</h2>
<p className="text-sm text-muted-foreground">Anahtar yalnızca oluşturulduğunda gösterilir. Güvenli bir yerde saklayın.</p></div>
{error && <p role="alert" className="text-sm text-red-600">{error}</p>}
{secret && <div className="space-y-2 rounded-md border p-3"><p className="text-sm">Bu anahtar tekrar gösterilmeyecek:</p><code className="block break-all">{secret}</code><button type="button" className="underline" onClick={() => setSecret("")}>Kapat</button></div>}
<div className="flex flex-wrap gap-2"><input className="min-w-0 rounded-md border bg-transparent px-3 py-2" aria-label="Anahtar adı" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} />
<button type="button" className="rounded-md border px-3 py-2" disabled={busy || !label.trim()} onClick={() => void change("create")}>Anahtar oluştur</button></div>
<ul className="space-y-2">{keys.map((key) => <li key={key.id} className="rounded-md border p-3">
<div className="flex flex-wrap items-center justify-between gap-2"><span>{key.label} · <code>{key.prefix}…</code> {key.revoked_at ? "(iptal edildi)" : ""}</span>
{!key.revoked_at && <span className="flex gap-2"><button type="button" className="underline" disabled={busy} onClick={() => void change("rotate", key.id)}>Yenile</button><button type="button" className="underline" disabled={busy} onClick={() => void change("revoke", key.id)}>İptal et</button></span>}</div>
</li>)}</ul>
</section>
);
}
