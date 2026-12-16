import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PermissionDisclosure } from "./PermissionDisclosure";
export function CodeScanner({
  onRead,
  onClose,
}: {
  onRead: (code: string) => void;
  onClose: () => void;
}) {
  const [cameraAllowed, setCameraAllowed] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const onReadRef = useRef(onRead);
  const onCloseRef = useRef(onClose);
  onReadRef.current = onRead;
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!cameraAllowed) return;
    let control: IScannerControls | undefined;
    let stopped = false;
    const reader = new BrowserMultiFormatReader();
    const stopWhenHidden = () => { if (document.visibilityState === "hidden") { control?.stop(); onCloseRef.current(); } };
    document.addEventListener("visibilitychange", stopWhenHidden);
    if (video.current)
      reader
        .decodeFromVideoDevice(undefined, video.current, (result) => {
          if (result) {
            const value = result.getText().trim();
            if (/^(?:\/\/|[a-z][a-z\d+.-]*:)/i.test(value)) {
              try {
                const url = new URL(value);
                if (url.protocol !== "https:" || url.username || url.password) throw new Error("unsafe_url");
                control?.stop();
                onReadRef.current(url.href.slice(0, 4096));
              } catch { toast.error("QR kodundaki bağlantı güvenli değil; yalnızca HTTPS adresleri açılabilir."); }
              return;
            }
            if (value.length > 4096) { toast.error("Kod içeriği izin verilen uzunluğu aşıyor."); return; }
            control?.stop();
            onReadRef.current(value);
          }
        })
        .then((c) => {
          control = c;
          if (stopped) c.stop();
        })
        .catch(() => {
          toast.error("Kamera açılamadı. Kamera iznini kontrol edin.");
          onCloseRef.current();
        });
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", stopWhenHidden);
      control?.stop();
    };
  }, [cameraAllowed]);
  if (!cameraAllowed) return <PermissionDisclosure title="Kamerayı QR veya barkod için kullan" description="Kamera yalnızca taramayı başlattığında açılır. Görüntü tarayıcıda işlenir ve kaydedilmez. Tarama yapmadan devam etmek için vazgeçebilirsin." onAllow={() => setCameraAllowed(true)} onCancel={onClose} />;
  return (
    <div className="space-y-2">
      <video ref={video} autoPlay playsInline muted className="aspect-video w-full rounded-md bg-secondary" />
      <Button variant="secondary" onClick={onClose}>
        Kapat
      </Button>
    </div>
  );
}
