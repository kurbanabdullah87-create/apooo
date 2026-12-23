import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Map, LocateFixed, ArrowUp, ArrowDown, Route as RouteIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeaturePage, FeatureCard, FeatureField, FeatureStatus, fieldClass } from "@/components/app/FeaturePage";
import { RouteButtons } from "@/components/app/RouteButtons";
import { coordsOf, getPosition } from "@/lib/geo";
import { optimizeRoute, routeDistance, routeEstimate, validPoint, type RoutePoint } from "@/lib/route-plan";
import { pageHead, useRecords } from "@/lib/work";
import { todayISO, formatTL } from "@/lib/finance";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/rota")({
  head: () => pageHead("Rota planı", "Günlük ziyaret sırası ve yol maliyeti."),
  component: RoutePage,
});
type Stop = RoutePoint & { title: string; address: string };
function RoutePage() {
  const appointments = useRecords("appointment"), jobs = useRecords("job");
  const [date,setDate] = useState(todayISO()), [lat,setLat] = useState(""), [lng,setLng] = useState("");
  const [speed,setSpeed] = useState("40"), [consumption,setConsumption] = useState("8"), [fuel,setFuel] = useState("45");
  const [order,setOrder] = useState<string[]>([]);
  const data = useMemo(() => {
    const points:Stop[] = []; let missing = 0;
    for (const [type,rows] of [["appointment",appointments.data??[]],["job",jobs.data??[]]] as const) {
      for (const row of rows) {
        const p = row.payload;
        if (String(p.date ?? p.planned_date ?? p.start_date ?? "").slice(0,10)!==date || p.status==="İptal") continue;
        const c = coordsOf(p);
        if (!c || !validPoint({...c,id:row.id})) { missing++; continue; }
        points.push({...c,id:type+":"+row.id,title:String(p.title ?? p.name ?? "Ziyaret"),address:String(p.address ?? "")});
      }
    }
    return {points,missing};
  },[appointments.data,jobs.data,date]);
  const stops = [...data.points].sort((a,b)=>{
    const ai=order.indexOf(a.id), bi=order.indexOf(b.id);
    return (ai<0?Infinity:ai)-(bi<0?Infinity:bi) || 0;
  });
  const start:RoutePoint = {id:"start",lat:Number(lat),lng:Number(lng)};
  const hasStart = lat.trim()!=="" && lng.trim()!=="" && validPoint(start);
  const km = hasStart ? routeDistance(start,stops) : 0;
  const estimate = routeEstimate(km,Number(speed),Number(consumption),Number(fuel));
  function move(index:number,delta:number) {
    const next=stops.map(p=>p.id), target=index+delta;
    if(target<0 || target>=next.length) return;
    [next[index],next[target]]=[next[target]!,next[index]!]; setOrder(next);
  }
  async function locate() {
    try { const p=await getPosition(); setLat(String(p.lat)); setLng(String(p.lng)); }
    catch(e) { toast.error(e instanceof Error ? e.message : "Konum alınamadı."); }
  }
  const field = (label:string,value:string,set:(s:string)=>void) => <FeatureField label={label}><input className={fieldClass} type="number" step="any" value={value} onChange={e=>set(e.target.value)}/></FeatureField>;
  return <FeaturePage icon={Map} title="Günlük rota" description="Ziyaretleri sıralayın, düz mesafeye göre yol ve yakıt tahmini alın.">
    <FeatureCard title="Başlangıç ve tahmin">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <FeatureField label="Gün"><input className={fieldClass} type="date" value={date} onChange={e=>{setDate(e.target.value);setOrder([]);}}/></FeatureField>
        {field("Enlem",lat,setLat)}{field("Boylam",lng,setLng)}{field("Ortalama hız (km/sa)",speed,setSpeed)}
        {field("Tüketim (L/100 km)",consumption,setConsumption)}{field("Litre fiyatı (₺)",fuel,setFuel)}
      </div>
      <Button variant="outline" onClick={()=>void locate()}><LocateFixed/>Mevcut konum</Button>
      {!hasStart && <p className="text-sm text-muted-foreground">Başlangıç koordinatlarını girin.</p>}
    </FeatureCard>
    <FeatureCard title="Ziyaret sırası">
      <FeatureStatus loading={appointments.isLoading||jobs.isLoading} error={appointments.isError||jobs.isError} empty={!stops.length}/>
      {data.missing>0 && <p role="status" className="text-sm text-amber-700 dark:text-amber-300">{data.missing} kayıtta koordinat yok.</p>}
      <Button disabled={!hasStart || !stops.length} onClick={()=>setOrder(optimizeRoute(start,stops).map(p=>p.id))}><RouteIcon/>Sırayı iyileştir</Button>
      {stops.map((p,i)=><article key={p.id} className="space-y-3 rounded-xl border p-3">
        <div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-full bg-primary/10 tabular-nums">{i+1}</span>
          <div className="min-w-0 flex-1"><strong>{p.title}</strong><p className="text-xs text-muted-foreground">{p.address}</p></div>
          <Button variant="ghost" size="icon" aria-label="Yukarı taşı" disabled={!i} onClick={()=>move(i,-1)}><ArrowUp/></Button>
          <Button variant="ghost" size="icon" aria-label="Aşağı taşı" disabled={i===stops.length-1} onClick={()=>move(i,1)}><ArrowDown/></Button></div>
        <RouteButtons p={{lat:p.lat,lng:p.lng,address:p.address}}/>
      </article>)}
      {hasStart && <p className="font-semibold tabular-nums">{km.toFixed(1)} km · {Math.round(estimate.minutes)} dk · {formatTL(estimate.fuelCost)}</p>}
      <p className="text-xs text-muted-foreground">Kuş uçuşu mesafesi kullanılır. Yol, trafik ve dönüş mesafesi hesaba katılmaz.</p>
    </FeatureCard>
  </FeaturePage>;
}
