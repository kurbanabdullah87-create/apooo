import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AssistantScope } from "@/lib/assistant-planning";
import { toast } from "sonner";

const reasons = ["Yanlış bilgi", "Zararlı", "Uygunsuz", "Diğer"] as const;
export function AssistantReport({ text, scope, userId, onClose }: { text: string; scope: AssistantScope; userId: string; onClose: () => void }) {
  const [reason, setReason] = useState<(typeof reasons)[number]>("Uygunsuz");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  async function send() {
    if (sending) return;
    setSending(true);
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { error } = await supabase.from("ai_reports").insert({ user_id: userId, scope, reason, note: note.trim(), answer_excerpt: text.slice(0, 500) });
      if (error) throw error;
      toast.success("Bildirim gönderildi."); onClose();
    } catch { toast.error("Bildirim gönderilemedi. Tekrar deneyin."); }
    finally { setSending(false); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !sending) onClose(); }}><DialogContent>
    <DialogHeader><DialogTitle>Yanıtı bildir</DialogTitle></DialogHeader>
    <p className="text-sm text-muted-foreground">Seçtiğiniz yanıtın ilk 500 karakteri, neden ve isteğe bağlı not geliştiriciye iletilir.</p>
    <blockquote className="max-h-32 overflow-y-auto rounded-lg bg-muted p-3 text-sm">{text.slice(0, 500)}</blockquote>
    <label className="grid gap-1 text-sm">Bildirim nedeni<select className="min-h-11 rounded-lg border bg-background px-3" value={reason} onChange={(e) => setReason(e.target.value as typeof reason)}>{reasons.map((item) => <option key={item}>{item}</option>)}</select></label>
    <Textarea aria-label="İsteğe bağlı not" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)}/>
    <Button type="button" disabled={sending} onClick={() => void send()}>{sending ? "Gönderiliyor…" : "Bildirimi gönder"}</Button>
  </DialogContent></Dialog>;
}
