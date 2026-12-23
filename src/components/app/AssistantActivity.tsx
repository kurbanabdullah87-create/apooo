import { useEffect, useRef, useState } from "react";

export function AssistantSpectrum({ active }: { active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!active || !navigator.mediaDevices?.getUserMedia || typeof AudioContext === "undefined") return;
    let closed = false;
    let stream: MediaStream | undefined;
    let context: AudioContext | undefined;
    let frame = 0;
    void navigator.mediaDevices.getUserMedia({ audio: true }).then(async (media) => {
      if (closed) { media.getTracks().forEach((track) => track.stop()); return; }
      stream = media;
      context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 64;
      context.createMediaStreamSource(media).connect(analyser);
      await context.resume();
      if (closed) return;
      const bins = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => {
        const surface = canvas.current;
        const ctx = surface?.getContext("2d");
        if (!surface || !ctx || closed) return;
        analyser.getByteFrequencyData(bins);
        ctx.clearRect(0, 0, surface.width, surface.height);
        ctx.fillStyle = "#6999ee";
        bins.forEach((value, i) => {
          const height = Math.max(2, value / 255 * surface.height);
          ctx.fillRect(i * 5, (surface.height - height) / 2, 3, height);
        });
        frame = requestAnimationFrame(draw);
      };
      draw();
    }).catch(() => { /* Speech recognition can still operate without a spectrum. */ });
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      if (context && context.state !== "closed") void context.close();
    };
  }, [active]);
  return active ? <div className="flex items-center gap-2 border-t px-4 py-2 text-xs text-muted-foreground" role="status">
    <canvas ref={canvas} width={160} height={28} aria-hidden="true" /> Mikrofon dinliyor
  </div> : null;
}

export function AssistantSteps() {
  return <ol aria-label="İşlem adımları" className="my-2 space-y-1 border-l border-primary/40 pl-3 text-xs text-muted-foreground">
    <li>✓ Komut alındı</li><li aria-current="step" className="font-medium text-primary">● Kayıtlar inceleniyor</li><li>○ Yanıt hazırlanacak</li>
  </ol>;
}

export function AssistantAnswer({ text }: { text: string }) {
  return <p className="whitespace-pre-line assistant-answer" aria-label={text}>
    {text.split(/(\s+)/).map((word, index) => /^\s+$/.test(word) ? word : <span key={index} aria-hidden="true"
      style={{ animationDelay: `${Math.min(index, 40) * 9}ms` }}>{word}</span>)}
  </p>;
}

export function DraftPreview({ label, value }: { label: string; value: string }) {
  return <div className="mt-2 grid grid-cols-2 gap-2 rounded-lg border p-2 text-xs" aria-label="Değişiklik önizlemesi">
    <div className="rounded bg-destructive/10 p-2"><span className="block text-muted-foreground">Önce</span>Kayıt yok</div>
    <div className="rounded bg-emerald-500/10 p-2"><span className="block text-muted-foreground">Sonra · {label}</span>{value}</div>
  </div>;
}

export function WorkflowChecklist() {
  const [checked, setChecked] = useState<number[]>([]);
  const steps = ["İş ve randevu bilgilerini belirle", "Kontrol listesini hazırla", "Malzemeleri doğrula", "İş formunu kontrol et"];
  return <fieldset className="mt-2 space-y-1 rounded-xl border p-2 text-xs">
    <legend className="px-1 font-medium">İş akışı kontrol listesi</legend>
    {steps.map((step, index) => <label key={step} className="flex min-h-8 items-center gap-2">
      <input type="checkbox" checked={checked.includes(index)} onChange={(event) => setChecked((old) => event.target.checked ? [...old, index] : old.filter((i) => i !== index))} />{step}
    </label>)}
    <p className="text-muted-foreground">{checked.length}/{steps.length} adım kontrol edildi</p>
  </fieldset>;
}

export function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setInset(Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop));
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    update();
    return () => { viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); };
  }, []);
  return inset;
}

export function ReadAnswer({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  useEffect(() => () => { if (speaking) window.speechSynthesis.cancel(); }, [speaking]);
  if (!supported) return null;
  function toggle() {
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "tr-TR";
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  }
  return <button type="button" className="min-h-11 px-2 text-xs" onClick={toggle}>{speaking ? "Durdur" : "Sesli oku"}</button>;
}
