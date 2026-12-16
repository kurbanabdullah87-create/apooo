import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PermissionDisclosure } from "./PermissionDisclosure";

interface Rec {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void;
}
type Ctor = new () => Rec;

/** Web Speech API ile sesle not: konuşulan Türkçe metni onText ile ekler. */
export function VoiceNoteButton({ onText }: { onText: (text: string) => void }) {
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  const rec = useRef<Rec | null>(null);
  const [on, setOn] = useState(false);
  const [consented, setConsented] = useState(false);
  const [showDisclosure, setShowDisclosure] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);
  useEffect(() => {
    const stopWhenHidden = () => { if (document.visibilityState === "hidden") { try { rec.current?.stop(); } catch { /* Recognition may have ended already. */ } } };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => document.removeEventListener("visibilitychange", stopWhenHidden);
  }, []);
  useEffect(() => {
    if (!on) return;
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [on]);
  if (!Ctor) return null;

  function startListening() {
    if (on) return void rec.current?.stop();
    startedAt.current = Date.now();
    setElapsed(0);
    const r = new Ctor!();
    r.lang = "tr-TR";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res?.isFinal && res[0]) onText(res[0].transcript.trim());
      }
    };
    r.onerror = (e) => toast.error(e.error === "not-allowed" ? "Mikrofon izni verilmedi" : "Ses tanıma hatası: " + e.error);
    r.onend = () => setOn(false);
    rec.current = r;
    r.start();
    setOn(true);
  }
  function toggle() {
    if (on) return void rec.current?.stop();
    if (!consented) { setShowDisclosure(true); return; }
    startListening();
  }
  return (
    <><Button type="button" variant={on ? "destructive" : "secondary"} className="h-11 w-full" onClick={toggle}>
      {on ? <Square /> : <Mic />}
      {on ? <><span>Dinleniyor… durdurmak için dokun</span><span aria-hidden="true" className="voice-note-dot ml-auto"/><span aria-hidden="true" className="voice-note-wave"><i/><i/><i/><i/><i/></span><span aria-hidden="true" className="tabular-nums text-xs">{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</span></> : "Sesle not ekle"}
    </Button>{showDisclosure && <PermissionDisclosure title="Sesle not eklemek için mikrofon" description="Mikrofon yalnızca kayıt başlattığında etkinleşir. Konuşma tarayıcı veya cihazın ses tanıma hizmetiyle metne çevrilir; uygulama arka planda dinleme yapmaz. Not, formu kaydedene kadar kaydedilmez." onCancel={() => setShowDisclosure(false)} onAllow={() => { setShowDisclosure(false); setConsented(true); startListening(); }} />}</>
  );
}
