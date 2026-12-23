export type PricePoint = { supplier:string; item:string; unit:string; price:number; currency:string; date:string };
const units: Record<string,[string,number]> = {
  kg:["kg",1],g:["kg",.001],t:["kg",1000],l:["L",1],ml:["L",.001],m:["m",1],cm:["m",.01],mm:["m",.001],
  "m²":["m²",1],"m³":["m³",1],adet:["adet",1],
};
export const normalizeItem = (s:string) => s.trim().toLocaleLowerCase("tr");
export function normalizedPrice(price:number, unit:string) {
  if (!Number.isFinite(price)||price<0) return null;
  const key=unit.trim().toLocaleLowerCase("tr"), entry=units[key];
  return entry ? {unit:entry[0],price:price/entry[1]} : {unit:key,price};
}
export function comparablePrices(points:PricePoint[], item:string, currency:string, unit:string) {
  const target=normalizedPrice(1,unit);
  if (!target) return [];
  const latest=new Map<string,PricePoint>();
  for (const p of points) {
    const n=normalizedPrice(p.price,p.unit);
    if (normalizeItem(p.item)!==normalizeItem(item)||p.currency!==currency||!n||n.unit!==target.unit) continue;
    const old=latest.get(p.supplier);
    if (!old||p.date>old.date) latest.set(p.supplier,{...p,price:n.price,unit:n.unit});
  }
  return [...latest.values()].sort((a,b)=>a.price-b.price);
}
