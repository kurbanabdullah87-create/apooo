import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Calculator, FileDown, Plus, Save, ShoppingCart, Trash2, FileText, Share2 } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FeaturePage, FeatureCard, FeatureField, FeatureStatus, fieldClass } from "@/components/app/FeaturePage";
import { calculateMetraj, defaultOptions, newRoom, roomMetrics, type Room, type Trade, type TradeOptions } from "@/lib/metraj";
import { parseFeatureData } from "@/lib/feature-data";
import { pageHead, useRecords, useSaveRecord } from "@/lib/work";
import { formatTL, todayISO } from "@/lib/finance";
import { toast } from "sonner";
import { exportFeaturePdf } from "@/lib/feature-pdf";

export const Route = createFileRoute("/_authenticated/metraj")({
  head: () => pageHead("Metraj", "Oda ölçüleri ve malzeme hesapları."),
  component: MetrajPage,
});
const trades: [Trade, string][] = [["boya","Boya"],["seramik","Fayans / seramik"],["siva","Alçı / sıva"],["parke","Laminat / parke"],["elektrik","Elektrik"],["tesisat","Tesisat"]];
const roomSchema = z.object({ id:z.string(), name:z.string(), width:z.number(), length:z.number(), height:z.number(),
  openings:z.array(z.object({width:z.number(),height:z.number(),count:z.number()})), points:z.number(), cablePerPoint:z.number(), pipe:z.number() });
const projectSchema = z.object({ rooms:z.array(roomSchema), trade:z.enum(["boya","seramik","siva","parke","elektrik","tesisat"]),
  options:z.object({coats:z.number(),coverage:z.number(),tileWidth:z.number(),tileHeight:z.number(),grout:z.number(),waste:z.number(),
    surface:z.enum(["wall","floor","both"]),plasterKg:z.number()}), prices:z.record(z.string(),z.number()) });
const numeric = (s: string) => Math.max(0, Number(s.replace(",", ".")) || 0);
function NumberField({ label, value, onChange }: { label:string; value:number; onChange:(n:number)=>void }) {
  return <FeatureField label={label}><input className={fieldClass} type="number" min="0" step="any" value={value} onChange={e => onChange(numeric(e.target.value))}/></FeatureField>;
}
function MetrajPage() {
  const router = useRouter();
  const projects = useRecords("measurement"), stock = useRecords("inventory"), jobs = useRecords("job"), movements=useRecords("stock_movement");
  const save = useSaveRecord("measurement"), offer = useSaveRecord("offer"), shopping = useSaveRecord("shopping");
  const [id,setId] = useState<string>(), [name,setName] = useState("Yeni metraj"), [job,setJob] = useState("");
  const [rooms,setRooms] = useState<Room[]>(() => [newRoom()]);
  const [trade,setTrade] = useState<Trade>("boya"), [options,setOptions] = useState<TradeOptions>(defaultOptions);
  const [prices,setPrices] = useState<Record<string,number>>({}), [customer,setCustomer] = useState("");
  const { totals, materials } = useMemo(() => calculateMetraj(rooms,trade,options),[rooms,trade,options]);
  const invalid = rooms.some(r => !r.name.trim() || r.width <= 0 || r.length <= 0 || r.height <= 0 || roomMetrics(r).openingsExceedWall)
    || (trade === "boya" && options.coverage <= 0) || (trade === "seramik" && (!options.tileWidth || !options.tileHeight));
  const updateRoom = (key:string, patch:Partial<Room>) => setRooms(rs => rs.map(r => r.id === key ? {...r,...patch} : r));
  const stockFor=(item:string)=>(stock.data??[]).find(r=>String(r.payload.name??"").toLocaleLowerCase("tr")===item.toLocaleLowerCase("tr"));
  const priceOf = (item:string) => {
    const card=stockFor(item);
    const last=card?(movements.data??[]).filter(r=>r.payload.item_id===card.id&&r.payload.operation==="in")
      .sort((a,b)=>b.created_at.localeCompare(a.created_at))[0]:undefined;
    return prices[item] ?? Number(last?.payload.unit_cost??card?.payload.cost??0);
  };
  const total = materials.reduce((s,m) => s + m.quantity * priceOf(m.name),0);
  const store = () => {
    if (invalid || !name.trim()) return void toast.error("Ölçüleri ve proje adını kontrol edin.");
    const savedPrices=Object.fromEntries(materials.map(m=>[m.name,priceOf(m.name)]));
    save.mutate({ id, payload:{ title:name.trim(), job_id:job, data_json:JSON.stringify({rooms,trade,options,prices:savedPrices}) } },{onSuccess:setId});
  };
  function load(row: NonNullable<typeof projects.data>[number]) {
    const data = parseFeatureData(row.payload.data_json,projectSchema,null as unknown as z.infer<typeof projectSchema>);
    if (!data || !data.rooms.length) return void toast.error("Metraj kaydı okunamadı.");
    setId(row.id); setName(String(row.payload.title ?? "")); setJob(String(row.payload.job_id ?? ""));
    setRooms(data.rooms); setTrade(data.trade); setOptions(data.options); setPrices(data.prices);
  }
  async function toOffer() {
    if (invalid || !customer.trim() || !name.trim() || !materials.length) return void toast.error("Müşteri ve ölçüleri kontrol edin.");
    const lines = materials.map(m => ({description:m.name,quantity:m.quantity,unitPrice:priceOf(m.name),kind:"material"}));
    await offer.mutateAsync({payload:{title:name,customer_name:customer.trim(),valid_until:todayISO(),status:"Taslak",
      items_json:JSON.stringify(lines),subtotal:total,discount:0,vat_rate:0,total,created_on:todayISO()}});
    router.history.push("/teklif");
  }
  async function toShopping() {
    if (invalid || !materials.length) return void toast.error("Ölçüleri kontrol edin.");
    for (const m of materials) await shopping.mutateAsync({payload:{source:"metraj",title:m.name,name:m.name,quantity:m.quantity,
      unit:m.unit,estimated_cost:m.quantity*priceOf(m.name),status:"Bekliyor",date:todayISO(),...(stockFor(m.name)?{inventory_item_id:stockFor(m.name)!.id}:{})}});
    router.history.push("/alim");
  }
  async function pdf(share=false) {
    try {
      await exportFeaturePdf(name,["Alan: "+totals.floor.toFixed(2)+" m2",...materials.map(m=>m.name+": "+m.quantity+" "+m.unit+" x "+priceOf(m.name)),
        "Toplam: "+total.toFixed(2)+" TL"],"metraj.pdf",share);
    } catch {toast.error("PDF hazırlanamadı.");}
  }
  return <FeaturePage icon={Calculator} title="Metraj & malzeme" description="Ölçüleri girin, ihtiyaç ve maliyeti hesaplayın.">
    <FeatureCard title="Proje">
      <div className="grid gap-3 sm:grid-cols-2">
        <FeatureField label="Proje adı"><input className={fieldClass} value={name} onChange={e=>setName(e.target.value)}/></FeatureField>
        <FeatureField label="İş"><select className={fieldClass} value={job} onChange={e=>setJob(e.target.value)}><option value="">İş seçilmedi</option>
          {(jobs.data??[]).map(r=><option key={r.id} value={r.id}>{String(r.payload.title ?? r.id)}</option>)}</select></FeatureField>
        <FeatureField label="Meslek"><select className={fieldClass} value={trade} onChange={e=>setTrade(e.target.value as Trade)}>{trades.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></FeatureField>
        <NumberField label="Fire (%)" value={options.waste} onChange={v=>setOptions({...options,waste:Math.min(100,v)})}/>
        {(trade==="boya" || trade==="seramik" || trade==="siva") && <FeatureField label="Yüzey"><select className={fieldClass} value={options.surface} onChange={e=>setOptions({...options,surface:e.target.value as TradeOptions["surface"]})}><option value="wall">Duvar</option><option value="floor">Zemin</option><option value="both">İkisi</option></select></FeatureField>}
        {trade==="boya" && <><NumberField label="Kat sayısı" value={options.coats} onChange={v=>setOptions({...options,coats:v})}/><NumberField label="Verim (m²/L)" value={options.coverage} onChange={v=>setOptions({...options,coverage:v})}/></>}
        {trade==="seramik" && <><NumberField label="Seramik eni (cm)" value={options.tileWidth} onChange={v=>setOptions({...options,tileWidth:v})}/><NumberField label="Boy (cm)" value={options.tileHeight} onChange={v=>setOptions({...options,tileHeight:v})}/><NumberField label="Derz (mm)" value={options.grout} onChange={v=>setOptions({...options,grout:v})}/></>}
        {trade==="siva" && <NumberField label="Sıva (kg/m²)" value={options.plasterKg} onChange={v=>setOptions({...options,plasterKg:v})}/>}
      </div>
    </FeatureCard>
    {rooms.map((r,i)=><FeatureCard key={r.id} title={`Oda ${i+1}`}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <FeatureField label="Ad"><input className={fieldClass} value={r.name} onChange={e=>updateRoom(r.id,{name:e.target.value})}/></FeatureField>
        <NumberField label="En (m)" value={r.width} onChange={v=>updateRoom(r.id,{width:v})}/>
        <NumberField label="Boy (m)" value={r.length} onChange={v=>updateRoom(r.id,{length:v})}/>
        <NumberField label="Yükseklik (m)" value={r.height} onChange={v=>updateRoom(r.id,{height:v})}/>
        {trade==="elektrik" && <><NumberField label="Nokta sayısı" value={r.points} onChange={v=>updateRoom(r.id,{points:v})}/><NumberField label="Nokta başı kablo (m)" value={r.cablePerPoint} onChange={v=>updateRoom(r.id,{cablePerPoint:v})}/></>}
        {trade==="tesisat" && <NumberField label="Boru (m)" value={r.pipe} onChange={v=>updateRoom(r.id,{pipe:v})}/>}
      </div>
      {r.width>0 && r.length>0 && <svg viewBox="0 0 200 100" className="h-24 w-48 text-primary" role="img" aria-label="Ölçülü oda krokisi"><rect x="25" y="12" width="150" height="60" rx="2" fill="currentColor" fillOpacity=".08" stroke="currentColor"/><text x="100" y="91" textAnchor="middle" fill="currentColor" fontSize="11">{r.width} m</text><text x="28" y="27" fill="currentColor" fontSize="10">{r.length} m</text></svg>}
      {r.openings.map((o,j)=><div key={j} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {(["width","height","count"] as const).map((k,n)=><NumberField key={k} label={["Boşluk eni (m)","Boyu (m)","Adet"][n]!} value={o[k]} onChange={v=>updateRoom(r.id,{openings:r.openings.map((x,z)=>z===j?{...x,[k]:v}:x)})}/>)}
        <Button variant="outline" onClick={()=>updateRoom(r.id,{openings:r.openings.filter((_,z)=>z!==j)})} aria-label="Boşluğu kaldır"><Trash2 className="size-4"/></Button>
      </div>)}
      {roomMetrics(r).openingsExceedWall && <p role="alert" className="text-destructive">Boşluklar duvar alanını aşıyor.</p>}
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>updateRoom(r.id,{openings:[...r.openings,{width:1,height:2,count:1}]})}><Plus/>Kapı / pencere</Button>
        <Button variant="ghost" disabled={rooms.length===1} onClick={()=>setRooms(rs=>rs.filter(x=>x.id!==r.id))}><Trash2/>Odayı kaldır</Button></div>
    </FeatureCard>)}
    <Button variant="outline" onClick={()=>setRooms(rs=>[...rs,newRoom(`Oda ${rs.length+1}`)])}><Plus/>Oda ekle</Button>
    <FeatureCard title="Hesap özeti">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[["Zemin",totals.floor,"m²"],["Duvar",totals.wall,"m²"],["Hacim",totals.volume,"m³"],["Çevre",totals.perimeter,"m"]].map(([label,v,u])=><div key={String(label)} className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">{label}</p><strong className="tabular-nums">{Number(v).toFixed(2)} {u}</strong></div>)}</div>
      {materials.map(m=><div key={m.name} className="grid grid-cols-2 items-end gap-3"><p>{m.name} · {m.quantity} {m.unit}</p><NumberField label="Birim fiyat (₺)" value={priceOf(m.name)} onChange={v=>setPrices({...prices,[m.name]:v})}/></div>)}
      <p className="text-xl font-bold tabular-nums">Tahmini maliyet {formatTL(total)}</p>
      <FeatureField label="Teklif müşterisi"><input className={fieldClass} value={customer} onChange={e=>setCustomer(e.target.value)}/></FeatureField>
      <div className="flex flex-wrap gap-2"><Button disabled={invalid||save.isPending} onClick={store}><Save/>Kaydet</Button>
        <Button variant="outline" disabled={invalid||offer.isPending} onClick={()=>void toOffer()}><FileText/>Teklife aktar</Button>
        <Button variant="outline" disabled={invalid||shopping.isPending} onClick={()=>void toShopping()}><ShoppingCart/>Alım listesine ekle</Button>
        <Button variant="outline" disabled={invalid} onClick={()=>void pdf()}><FileDown/>PDF</Button>
        <Button variant="outline" disabled={invalid} onClick={()=>void pdf(true)}><Share2/>Paylaş</Button></div>
    </FeatureCard>
    <FeatureCard title="Kayıtlı projeler"><FeatureStatus loading={projects.isLoading} error={projects.isError} empty={!projects.data?.length}/>
      {(projects.data??[]).map(r=><Button key={r.id} variant="ghost" className="w-full justify-start" onClick={()=>load(r)}>{String(r.payload.title ?? "Metraj")}</Button>)}</FeatureCard>
  </FeaturePage>;
}
