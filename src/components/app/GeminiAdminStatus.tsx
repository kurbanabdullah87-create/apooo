import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { geminiErrorCode, geminiMessage } from "@/lib/gemini-errors";

export function GeminiAdminStatus() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [key, setKey] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [testConfirmed, setTestConfirmed] = useState(false);
  const check = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("gemini-assistant", { body: { action: "status" } });
      if (error || typeof data?.configured !== "boolean") throw new Error("status_unavailable");
      return data.configured as boolean;
    },
    onSuccess: setConfigured,
    onError: () => setConfigured(null),
  });
  const connect = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("gemini-assistant", { body: { action: "configure", key: key.trim(), paidConfirmed: confirmed } });
      if (error) throw new Error(geminiMessage(await geminiErrorCode(error)));
      if (data?.configured !== true) throw new Error(geminiMessage("provider_unavailable"));
    },
    onSuccess: () => { setKey(""); setConfirmed(false); setConfigured(true); check.reset(); },
  });
  const test = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("gemini-assistant", { body: { action: "test", paidConfirmed: true } });
      if (error) throw new Error(geminiMessage(await geminiErrorCode(error)));
      if (data?.verified !== true) throw new Error(geminiMessage("provider_unavailable"));
    },
    onSuccess: () => setTestConfirmed(false),
  });
  return <section className="space-y-3 rounded-2xl border bg-card p-4">
    <h2 className="font-semibold">Google Gemini bağlantısı</h2>
    <p className="text-sm text-muted-foreground">Anahtar sunucuda saklanır. Yapılandırıldığında kullanıcılar kendi API anahtarlarını girmeden, aktarım onayı vererek kullanabilir.</p>
    <p role="status" className="text-sm">{check.isError ? "Durum alınamadı. Sunucu bağlantısını kontrol edin." : configured === null ? "Yapılandırma henüz kontrol edilmedi." : configured ? "Sunucu ayarları mevcut. Sağlayıcı yanıtı ayrıca doğrulanmalıdır." : "Sunucu anahtarı veya veri işleme ayarı eksik."}</p>
    <Button type="button" variant="outline" disabled={check.isPending} onClick={() => check.mutate()}>{check.isPending ? "Kontrol ediliyor…" : "Bağlantı ayarını kontrol et"}</Button>
    {configured && <div className="space-y-2 rounded-xl border p-3">
      <label className="flex items-start gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={testConfirmed} onChange={(event) => setTestConfirmed(event.target.checked)} className="mt-0.5"/>Gerçek Gemini yanıt testi için olası API ücretini onaylıyorum.</label>
      <Button type="button" variant="outline" disabled={!testConfirmed || test.isPending} onClick={() => test.mutate()}>{test.isPending ? "Test ediliyor…" : "Gerçek yanıtı test et"}</Button>
      {test.isSuccess && <p role="status" className="text-sm text-primary">Gemini gerçek yanıt üretti.</p>}
      {test.isError && <p role="alert" className="text-sm text-destructive">{test.error.message}</p>}
    </div>}
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); if (confirmed && key.trim() && !connect.isPending) connect.mutate(); }}>
      <div className="space-y-1"><Label htmlFor="gemini-key">Google Gemini API anahtarı</Label><Input id="gemini-key" type="password" autoComplete="new-password" value={key} onChange={(event) => setKey(event.target.value)} minLength={20} maxLength={200} required/></div>
      <label className="flex items-start gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} required className="mt-0.5"/>Google projesinin ücretli veri işleme koşullarını ve bağlantı testinin olası kullanım ücretini doğruladım.</label>
      <Button type="submit" disabled={!confirmed || key.trim().length < 20 || connect.isPending}>{connect.isPending ? "Bağlanıyor…" : "Gemini’yi bağla"}</Button>
      {connect.isError && <p role="alert" className="text-sm text-destructive">{connect.error.message}</p>}
      {connect.isSuccess && <p role="status" className="text-sm text-primary">Anahtar sunucuda şifreli olarak kaydedildi.</p>}
    </form>
    <p className="text-xs text-muted-foreground">Anahtar yalnızca yetkili sunucu üzerinden Supabase Vault’a kaydedilir. Kullanıcılara gösterilmez.</p>
  </section>;
}
