import { useEffect, useState } from "react";
import { Check, Copy, MessageCircle, MessageSquare } from "lucide-react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTemplates } from "@/lib/data";
import { fillTemplate, openWhatsApp, smsLink, smsMetrics, smsAscii } from "@/lib/templates";
import { cn } from "@/lib/utils";

export function MessageSheet({
  open,
  onOpenChange,
  phone,
  vars,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  phone: string;
  vars: Record<string, string>;
}) {
  const templates = useTemplates();
  const [selected, setSelected] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const [ascii, setAscii] = useState(false);
  const outgoing = ascii ? smsAscii(text) : text;
  const metrics = smsMetrics(outgoing);
  const unresolved = /\[[^\]]+\]/.test(outgoing);
  const confirmFields = () => !unresolved || window.confirm("Doldurulmamış alanlar var. Yine de göndermek istiyor musunuz?");

  useEffect(() => {
    if (!open) {
      setSelected(null);
      setText("");
      setCopied(false);
      setAscii(false);
    }
  }, [open]);

  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent className="max-h-[92dvh]">
        <DrawerHeader>
          <DrawerTitle>Mesaj gönder</DrawerTitle>
        </DrawerHeader>
        <div className="space-y-4 overflow-y-auto px-4 pb-8">
          <div className="flex flex-wrap gap-2">
            {templates.data?.map((t) => (
              <button type="button"
                key={t.id}
                onClick={() => {
                  setSelected(t.id);
                  setText(fillTemplate(t.body, vars));
                }}
                className={cn("rounded-full border px-3 py-1.5 text-xs font-medium", selected === t.id ? "border-primary bg-accent text-primary" : "bg-secondary")}
              >
                {t.title}
              </button>
            ))}
          </div>
          <Textarea rows={6} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Bir şablon seçin veya yazın" aria-describedby="message-length" />
          <p id="message-length" className="-mt-3 text-right text-[10px] text-muted-foreground">{metrics.characters} karakter · {metrics.segments} SMS · {metrics.encoding}</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ascii} onChange={(event) => setAscii(event.target.checked)} /> Türkçe karaktersiz gönder</label>
          {text && <div className="message-preview rounded-2xl border bg-secondary/45 p-3"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Mesaj önizlemesi</p><p className="whitespace-pre-wrap text-sm leading-6">{outgoing}</p><Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => void navigator.clipboard.writeText(outgoing).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1600); }).catch(() => setCopied(false))}>{copied ? <Check className="copy-morph"/> : <Copy/>}{copied ? "Kopyalandı" : "Mesajı kopyala"}</Button></div>}
          <p className="text-xs text-muted-foreground">Köşeli parantezde kalan alanları göndermeden önce düzenleyin.</p>
          <div className="grid grid-cols-2 gap-3">
            <Button className="h-12" disabled={!text} onClick={() => { if (confirmFields()) openWhatsApp(phone, outgoing); }}>
              <MessageCircle /> WhatsApp
            </Button>
            <Button asChild variant="secondary" className="h-12" disabled={!text}>
              <a href={smsLink(phone, outgoing)} onClick={(event) => { if (!outgoing || !confirmFields()) event.preventDefault(); }}>
                <MessageSquare /> SMS
              </a>
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
