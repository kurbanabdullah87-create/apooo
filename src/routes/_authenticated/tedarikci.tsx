import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Truck, Plus, ShoppingCart, Phone } from "lucide-react";
import { addMonths, format } from "date-fns";
import { LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Button } from "@/components/ui/button";
import { FeaturePage, FeatureCard, FeatureField, FeatureStatus, fieldClass } from "@/components/app/FeaturePage";
import { RouteButtons } from "@/components/app/RouteButtons";
import { pageHead, useRecords, useSaveRecord } from "@/lib/work";
import { todayISO } from "@/lib/finance";
import { stockBalance, isCriticalStock } from "@/lib/stock";
import { comparablePrices, normalizeItem, normalizedPrice, type PricePoint } from "@/lib/supplier-prices";
import { toast } from "sonner";
export const Route = createFileRoute("/_authenticated/tedarikci")({
  head: () => pageHead("Tedarikçi defteri","Tedarikçi kartları ve birim fiyat karşılaştırması."),
  component: SupplierPage,
});
function SupplierPage() {
  const suppliers=useRecords("supplier"), prices=useRecords("supplier_price"), inventory=useRecords("inventory"), movements=useRecords("stock_movement");
  const saveSupplier=useSaveRecord("supplier"), savePrice=useSaveRecord("supplier_price"), shopping=useSaveRecord("shopping");
  const stockRows=inventory.data??[];
  const stockItem=(r:typeof stockRows[number])=>({id:r.id,payload:{initial_stock:r.payload.initial_stock??0,critical_stock:r.payload.critical_stock??0}});
  const stockMoves=(movements.data??[]).map(r=>({payload:{item_id:r.payload.item_id??null,operation:r.payload.operation??null,quantity:r.payload.quantity??0}}));
  const [name,setName]=useState(""), [phone,setPhone]=useState(""), [address,setAddress]=useState(""), [groups,setGroups]=useState("");
  const [term,setTerm]=useState("30"), [balance,setBalance]=useState(""), [rating,setRating]=useState("3");
  const [supplier,setSupplier]=useState(""), [item,setItem]=useState(""), [unit,setUnit]=useState("adet"), [price,setPrice]=useState(""), [date,setDate]=useState(todayISO());
  const [currency,setCurrency]=useState("TRY"), [compareItem,setCompareItem]=useState(""), [compareUnit,setCompareUnit]=useState("adet");
  const points:PricePoint[]=useMemo(()=>(prices.data??[]).map(r=>({supplier:String(r.payload.supplier_id??""),item:String(r.payload.item??""),
    unit:String(r.payload.unit??"adet"),price:Number(r.payload.price??0),currency:String(r.payload.currency??"TRY"),date:String(r.payload.date??"")})),[prices.data]);
  const comparison=comparablePrices(points,compareItem,currency,compareUnit);
  const start=format(addMonths(new Date(),-6),"yyyy-MM-dd");
  const trend=points.filter(p=>normalizeItem(p.item)===normalizeItem(compareItem)&&p.currency===currency&&p.date>=start&&normalizedPrice(p.price,p.unit)?.unit===normalizedPrice(1,compareUnit)?.unit)
    .map(p=>({date:p.date,price:normalizedPrice(p.price,p.unit)!.price,supplier:p.supplier})).sort((a,b)=>a.date.localeCompare(b.date));
  const supplierName=(id:string)=>String(suppliers.data?.find(r=>r.id===id)?.payload.name??"Tedarikçi");
  function addSupplier() {
    if(!name.trim()) return void toast.error("Tedarikçi adı girin.");
    saveSupplier.mutate({payload:{name:name.trim(),phone,address,groups,term_days:Math.max(0,Number(term)||0),balance_note:balance,rating:Number(rating)}},
      {onSuccess:()=>{setName("");setPhone("");setAddress("");setGroups("");setBalance("");}});
  }
  function addPrice() {
    if(!supplier||!item.trim()||price===""||!Number.isFinite(Number(price))||Number(price)<0||!date) return void toast.error("Fiyat bilgilerini tamamlayın.");
    const stock=inventory.data?.find(r=>normalizeItem(String(r.payload.name??""))===normalizeItem(item));
    savePrice.mutate({payload:{supplier_id:supplier,item:item.trim(),unit,price:Number(price),currency,date,stock_item_id:stock?.id??""}},
      {onSuccess:()=>{setCompareItem(item);setCompareUnit(unit);setPrice("");}});
  }
  function addShopping(product:string,qty:number,selected:PricePoint) {
    const n=normalizedPrice(selected.price,selected.unit), target=normalizedPrice(1,compareUnit);
    if(!n||!target) return;
    shopping.mutate({payload:{source:"supplier",title:product,name:product,quantity:qty,unit:compareUnit,
      estimated_cost:qty*n.price/target.price,status:"Bekliyor",supplier_id:selected.supplier,date:todayISO()}});
  }
  return <FeaturePage icon={Truck} title="Tedarikçi defteri" description="Alış fiyatlarını karşılaştırın ve satın alma listenizi hazırlayın.">
    <FeatureCard title="Tedarikçi ekle"><div className="grid gap-3 sm:grid-cols-2">
      {([[ "Ad",name,setName],["Telefon",phone,setPhone],["Adres / konum",address,setAddress],["Ürün grupları",groups,setGroups],
        ["Vade (gün)",term,setTerm],["Bakiye notu",balance,setBalance]] as [string,string,(s:string)=>void][]).map(([l,v,set])=>
        <FeatureField key={l} label={l}><input className={fieldClass} value={v} onChange={e=>set(e.target.value)}/></FeatureField>)}
      <FeatureField label="Puan"><select className={fieldClass} value={rating} onChange={e=>setRating(e.target.value)}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></FeatureField>
    </div><Button disabled={saveSupplier.isPending} onClick={addSupplier}><Plus/>Kaydet</Button>
      <FeatureStatus loading={suppliers.isLoading} error={suppliers.isError} empty={!suppliers.data?.length}/>
      {(suppliers.data??[]).map(r=><article key={r.id} className="space-y-2 rounded-xl border p-3">
        <strong>{String(r.payload.name)}</strong><p className="text-sm text-muted-foreground">{String(r.payload.groups??"")} · {String(r.payload.term_days??0)} gün vade</p>
        {r.payload.phone&&<a className="inline-flex items-center gap-2 text-sm text-primary" href={`tel:${String(r.payload.phone).replace(/[^+\d]/g,"")}`}><Phone className="size-4"/>Ara</a>}
        <RouteButtons p={{address:String(r.payload.address??"")}}/>
      </article>)}
    </FeatureCard>
    <FeatureCard title="Fiyat kaydı"><div className="grid gap-3 sm:grid-cols-2">
      <FeatureField label="Tedarikçi"><select className={fieldClass} value={supplier} onChange={e=>setSupplier(e.target.value)}><option value="">Seçin</option>
        {(suppliers.data??[]).map(r=><option key={r.id} value={r.id}>{String(r.payload.name)}</option>)}</select></FeatureField>
      <FeatureField label="Ürün"><input className={fieldClass} list="supplier-stock" value={item} onChange={e=>setItem(e.target.value)}/></FeatureField>
      <datalist id="supplier-stock">{(inventory.data??[]).map(r=><option key={r.id} value={String(r.payload.name??"")}/>)}</datalist>
      <FeatureField label="Birim"><input className={fieldClass} value={unit} onChange={e=>setUnit(e.target.value)}/></FeatureField>
      <FeatureField label="Birim fiyat"><input className={fieldClass} type="number" min="0" step="any" value={price} onChange={e=>setPrice(e.target.value)}/></FeatureField>
      <FeatureField label="Para birimi"><select className={fieldClass} value={currency} onChange={e=>setCurrency(e.target.value)}>{["TRY","USD","EUR"].map(c=><option key={c}>{c}</option>)}</select></FeatureField>
      <FeatureField label="Tarih"><input className={fieldClass} type="date" value={date} onChange={e=>setDate(e.target.value)}/></FeatureField>
    </div><Button disabled={savePrice.isPending} onClick={addPrice}><Plus/>Fiyat ekle</Button></FeatureCard>
    <FeatureCard title="Fiyat karşılaştırması">
      <div className="grid grid-cols-2 gap-3"><FeatureField label="Ürün"><input className={fieldClass} value={compareItem} onChange={e=>setCompareItem(e.target.value)}/></FeatureField>
        <FeatureField label="Birim"><input className={fieldClass} value={compareUnit} onChange={e=>setCompareUnit(e.target.value)}/></FeatureField></div>
      <FeatureStatus loading={prices.isLoading} error={prices.isError} empty={!comparison.length}/>
      {comparison.map((p,i)=><div key={p.supplier} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
        <div><strong>{supplierName(p.supplier)}</strong> {i===0&&<span className="rounded-full bg-primary/10 px-2 text-xs text-primary">En ucuz</span>}
          <p className="text-sm tabular-nums">{p.price/(normalizedPrice(1,compareUnit)?.price??1)} {currency} / {compareUnit}</p></div>
        <Button size="sm" variant="outline" disabled={shopping.isPending} onClick={()=>addShopping(compareItem,1,p)}><ShoppingCart/>1 birim ekle</Button>
      </div>)}
      {trend.length>1&&<div className="h-48 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={trend}>
        <CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="date" tick={{fontSize:10}}/><YAxis/><Tooltip/><Line type="monotone" dataKey="price" stroke="var(--primary)" isAnimationActive={false}/>
      </LineChart></ResponsiveContainer></div>}
    </FeatureCard>
    <FeatureCard title="Kritik stok"><p className="text-sm text-muted-foreground">Mevcut fiyatı görmek için ürüne dokunun.</p>
      {stockRows.filter(r=>isCriticalStock(stockItem(r),stockMoves)).map(r=><Button key={r.id} variant="outline" onClick={()=>{
        setCompareItem(String(r.payload.name??""));setCompareUnit(String(r.payload.unit??"adet"));
      }}>{String(r.payload.name)} · {stockBalance(stockItem(r),stockMoves)}</Button>)}
      {!stockRows.some(r=>isCriticalStock(stockItem(r),stockMoves))&&<p className="text-sm text-muted-foreground">Kritik stok yok.</p>}
    </FeatureCard>
  </FeaturePage>;
}
