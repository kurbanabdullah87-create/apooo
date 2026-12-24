import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { coordsOf, distanceMeters, getPosition, type Coords } from "@/lib/geo";
import type { WorkRecord } from "@/lib/work";
import { PermissionDisclosure } from "./PermissionDisclosure";

export function GeofenceTimer({ jobs, transition }: {
  jobs: WorkRecord[]; transition: (id: string, entering: boolean) => Promise<boolean>;
}) {
  const [id, setId] = useState(""); const [radius, setRadius] = useState(150);
  const [pin, setPin] = useState<Coords | null>(null); const [watching, setWatching] = useState(false);
  const [message, setMessage] = useState("");
  const [locationAction, setLocationAction] = useState<"pin" | "watch" | null>(null);
  const inside = useRef<boolean | null>(null), autoStarted = useRef(false), busy = useRef(false);
  const callback = useRef(transition); callback.current = transition;
  const selected = jobs.find((job) => job.id === id);
  const center = pin ?? (selected ? coordsOf(selected.payload) : null);
  const lat = center?.lat, lng = center?.lng;
  useEffect(() => {
    if (!watching || lat === undefined || lng === undefined || !navigator.geolocation) return;
    inside.current = null;
    const watch = navigator.geolocation.watchPosition((position) => {
      const distance = distanceMeters({ lat, lng }, { lat: position.coords.latitude, lng: position.coords.longitude });
      const next = distance <= radius ? true : distance >= radius + 30 ? false : inside.current;
      if (next === null || next === inside.current || busy.current) return;
      inside.current = next;
      if (!next && !autoStarted.current) { setMessage("Alan dışında"); return; }
      busy.current = true;
      void callback.current(id, next).then((changed) => {
        if (next && changed) autoStarted.current = true;
        if (!next) autoStarted.current = false;
        setMessage(next ? "Alan içinde" : "Alan dışında");
      }).catch(() => setMessage("Sayaç güncellenemedi.")).finally(() => { busy.current = false; });
    }, () => setMessage("Konum alınamadı."), { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
    return () => {
      navigator.geolocation.clearWatch(watch);
      if (autoStarted.current) {
        autoStarted.current = false;
        void callback.current(id, false).catch(() => {});
      }
    };
  }, [watching, lat, lng, radius, id]);
  function stop() {
    setWatching(false);
    if (autoStarted.current) {
      autoStarted.current = false;
      void callback.current(id, false).catch(() => setMessage("Sayaç duraklatılamadı."));
    }
  }
  return <details className="rounded-xl border bg-card p-3">
    <summary className="cursor-pointer font-medium">Konumla iş sayacı</summary>
    <div className="mt-3 space-y-2 text-sm">
      <p className="text-xs text-muted-foreground">Takip yalnızca bu ekran açıkken çalışır.</p>
      <select value={id} disabled={watching} onChange={(e) => { setId(e.target.value); setPin(null); }} className="h-10 w-full rounded-lg border bg-background px-2">
        <option value="">İş seçin</option>{jobs.map((job) => <option key={job.id} value={job.id}>{String(job.payload.title ?? "İş")}</option>)}
      </select>
      <label className="text-xs">Yarıçap (metre)<Input type="number" min="50" max="5000" value={radius} disabled={watching} onChange={(e) => setRadius(Math.max(50, Math.min(5000, Number(e.target.value) || 50)))} /></label>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!id || watching} onClick={() => setLocationAction("pin")}>Merkezi burada belirle</Button>
        <Button disabled={!id || lat === undefined || lng === undefined} onClick={() => watching ? stop() : setLocationAction("watch")}>{watching ? "Takibi durdur" : "Takibi başlat"}</Button>
      </div>
      {locationAction && <PermissionDisclosure title="Konumla iş sayacı" description={locationAction === "watch" ? "Konum, bu ekran açıkken iş alanına giriş ve çıkışı algılayıp sayacı yönetmek için izlenir. Takibi istediğiniz zaman durdurabilirsiniz." : "Mevcut konumunuz seçilen iş alanının merkezini belirlemek için bir kez okunur."} onCancel={() => setLocationAction(null)} onAllow={() => {
        const action = locationAction; setLocationAction(null);
        if (action === "watch") setWatching(true);
        else void getPosition().then(setPin).catch(() => setMessage("Konum alınamadı."));
      }}/>}
      {message && <p role="status" className="text-xs">{message}</p>}
    </div>
  </details>;
}
