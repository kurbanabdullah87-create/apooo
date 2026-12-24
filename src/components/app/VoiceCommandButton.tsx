import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Mic, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sanitizeText } from "@/lib/security/appGuard";
import { PermissionDisclosure } from "./PermissionDisclosure";

interface RecognitionResult { transcript: string }
interface RecognitionEvent { resultIndex: number; results: ArrayLike<ArrayLike<RecognitionResult> & { isFinal: boolean }> }
interface Recognition { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: RecognitionEvent) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null; start(): void; stop(): void }
type RecognitionConstructor = new () => Recognition;

export function VoiceCommandButton({ onSearch, onTranscript }: { onSearch: (query: string) => void; onTranscript?: (text: string) => void }) {
  const [listening, setListening] = useState(false);
  const [consented, setConsented] = useState(false);
  const [showDisclosure, setShowDisclosure] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const pointerStart = useRef<{ id: number; x: number } | null>(null);
  const suppressClick = useRef(false);
  const speechWindow = window as Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  const RecognitionCtor = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
  useEffect(() => {
    const stopWhenHidden = () => { if (document.visibilityState === "hidden") { try { recognition.current?.stop(); } catch { /* Recognition may have ended already. */ } } };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => document.removeEventListener("visibilitychange", stopWhenHidden);
  }, []);
  if (!RecognitionCtor) return null;

  function run(raw: string) {
    const command = raw.trim();
    if (onTranscript) { onTranscript(sanitizeText(command)); return; }
    const normalized = command.toLocaleLowerCase("tr-TR");
    const routes: Array<[string[], string]> = [
      [["panel", "ana sayfa"], "/panel"], [["işler", "iş listesi"], "/isler"], [["müşteriler", "cari"], "/cari"],
      [["yevmiye", "bordro"], "/yevmiye"], [["ekipman", "makineler"], "/ekipman"], [["randevular", "randevu"], "/randevu"],
      [["giderler", "gider"], "/giderler"], [["kasa", "para akışı", "hesap hareketleri"], "/banka"], [["döviz", "kur"], "/doviz"],
    ];
    if (normalized === "yeni iş ekle" || normalized === "iş ekle") {
      window.dispatchEvent(new Event("saha-request-job-form"));
      toast.success("Yeni iş formu açılıyor.");
      return;
    }
    if (normalized.startsWith("müşteri ara ")) {
      onSearch(command.slice("müşteri ara ".length).trim());
      return;
    }
    if (normalized.startsWith("not ekle ")) {
      const note = sanitizeText(command.slice("not ekle ".length));
      if (!note) { toast.error("Not metni boş olamaz."); return; }
      try { localStorage.setItem("panel_note", note); window.dispatchEvent(new Event("saha-panel-note")); toast.success("Not panelde kaydedildi."); }
      catch { toast.error("Not bu cihazda saklanamadı."); }
      window.dispatchEvent(new Event("saha-open-panel"));
      return;
    }
    const match = routes.find(([words]) => words.includes(normalized));
    if (match) { window.dispatchEvent(new CustomEvent("saha-navigate", { detail: match[1] })); toast.success(`Açılıyor: ${command}`); return; }
    toast.error("Komutu anlayamadım. Panel, İşler, Cari, Randevu, Kasa veya Para Akışı deneyin.");
  }

  function startListening() {
    if (!RecognitionCtor) return;
    if (listening) { recognition.current?.stop(); return; }
    try {
      const instance = new RecognitionCtor();
      instance.lang = "tr-TR"; instance.continuous = false; instance.interimResults = false;
      instance.onresult = (event) => { const result = event.results[event.resultIndex]; const text = result?.[0]?.transcript; if (result?.isFinal && text) run(text); };
      instance.onerror = (event) => toast.error(event.error === "not-allowed" ? "Sesli komut için mikrofon izni gerekli." : "Ses tanınamadı. Tekrar deneyin.");
      instance.onend = () => setListening(false);
      recognition.current = instance; instance.start(); setListening(true);
    } catch { setListening(false); toast.error("Sesli komut başlatılamadı."); }
  }

  function toggle() {
    if (listening) { recognition.current?.stop(); return; }
    if (!consented) { setShowDisclosure(true); return; }
    startListening();
  }

  function pressStart(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    pointerStart.current = { id: event.pointerId, x: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (consented) { suppressClick.current = true; startListening(); }
  }
  function pressMove(event: PointerEvent<HTMLButtonElement>) {
    if (!pointerStart.current || pointerStart.current.id !== event.pointerId) return;
    if (pointerStart.current.x - event.clientX < 48) return;
    pointerStart.current = null;
    if (consented) { suppressClick.current = true; recognition.current?.stop(); }
  }
  function pressEnd(event: PointerEvent<HTMLButtonElement>) {
    if (!pointerStart.current || pointerStart.current.id !== event.pointerId) return;
    pointerStart.current = null;
    if (consented) { suppressClick.current = true; recognition.current?.stop(); window.setTimeout(() => { suppressClick.current = false; }, 0); }
  }

  return <><span className="voice-command-control relative inline-flex"><Button variant={listening ? "destructive" : "ghost"} size="icon" aria-label={listening ? "Dinleniyor; sola kaydırarak iptal et" : "Sesli komut"} title={listening ? "Basılı tutun; sola kaydırarak iptal edin" : "Sesli komut"} className={listening ? "voice-command-recording" : ""} onClick={(event) => { if (suppressClick.current && event.detail > 0) { suppressClick.current = false; return; } toggle(); }} onPointerDown={pressStart} onPointerMove={pressMove} onPointerUp={pressEnd} onPointerCancel={pressEnd}>{listening ? <Square className="size-4"/> : <Mic className="size-4"/>}</Button>{listening && <span aria-hidden="true" className="voice-command-cancel-hint">Sola kaydır: iptal</span>}</span>{showDisclosure && <PermissionDisclosure title="Sesli komut için mikrofon" description="Mikrofon yalnızca sesli komut başlattığında kullanılır. Tarayıcının ses tanıma hizmeti sesi metne çevirebilir; arka planda dinleme yapılmaz." onCancel={() => setShowDisclosure(false)} onAllow={() => { setShowDisclosure(false); setConsented(true); startListening(); }} />}</>;
}
