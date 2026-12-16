import { useState } from "react";
import { Loader2, LocateFixed, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { coordsOf, getPosition } from "@/lib/geo";
import type { Payload } from "@/lib/work";
import { PermissionDisclosure } from "./PermissionDisclosure";

export function LocationButton({ value, onChange }: { value: Payload; onChange: (p: Payload) => void }) {
  const [busy, setBusy] = useState(false);
  const [radarPulse, setRadarPulse] = useState(0);
  const [consented, setConsented] = useState(false);
  const [showDisclosure, setShowDisclosure] = useState(false);
  const c = coordsOf(value);
  async function locate() {
    setBusy(true);
    try {
      const pos = await getPosition();
      onChange({ ...value, lat: pos.lat, lng: pos.lng });
      setRadarPulse((pulse) => pulse + 1);
      toast.success("Konum kaydedildi");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Konum alınamadı");
    } finally {
      setBusy(false);
    }
  }
  function capture() {
    if (!consented) { setShowDisclosure(true); return; }
    void locate();
  }
  return (
    <><div className="flex items-center gap-2">
      <Button type="button" variant="secondary" className="h-11 flex-1" disabled={busy} onClick={() => void capture()}>
        <span className="relative grid size-5 shrink-0 place-items-center">
          {radarPulse > 0 && <i key={radarPulse} className="location-radar" aria-hidden="true"/>}
          <LocateFixed className={busy ? "location-pin-bounce" : c ? "location-pinned" : ""} />
          {busy && <Loader2 className="absolute size-3 animate-spin bg-secondary"/>}
        </span>
        {c ? `Konum: ${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}` : "Mevcut konumu kaydet"}
      </Button>
      {c && (
        <Button type="button" variant="ghost" size="icon" aria-label="Konumu sil" onClick={() => onChange({ ...value, lat: null, lng: null })}>
          <X />
        </Button>
      )}
    </div>{showDisclosure && <PermissionDisclosure title="Bu kayda konum ekle" description="Tarayıcı mevcut konumunu yalnızca bu müşteri veya iş kaydına eklemek için ister. Arka planda konum alınmaz. Konum kaydı oluşturmak istemiyorsan vazgeçebilirsin." onCancel={() => setShowDisclosure(false)} onAllow={() => { setShowDisclosure(false); setConsented(true); void locate(); }} />}</>
  );
}
