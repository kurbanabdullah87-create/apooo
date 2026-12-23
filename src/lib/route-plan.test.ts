import { describe, expect, it } from "vitest";
import { haversineKm, optimizeRoute, routeDistance, routeEstimate } from "./route-plan";
const start={id:"s",lat:40,lng:30};
describe("rota",()=>{
  it("tek ve iki durak ile boş rotayı işler",()=>{
    const p={id:"a",lat:40.01,lng:30}, q={id:"b",lat:40.02,lng:30};
    expect(optimizeRoute(start,[])).toEqual([]);
    expect(optimizeRoute(start,[q,p]).map(p=>p.id)).toEqual(["a","b"]);
    expect(haversineKm(start,start)).toBe(0);
    expect(routeEstimate(100,50,8,40)).toEqual({minutes:120,fuelCost:320});
  });
  it("12 durakta mesafeyi artırmaz ve hızlı çalışır",()=>{
    const stops=Array.from({length:12},(_,i)=>({id:String(i),lat:40+(i%3)*.01,lng:30+((i*7)%13)*.01}));
    const before=performance.now(), result=optimizeRoute(start,stops), elapsed=performance.now()-before;
    expect(result).toHaveLength(12);expect(routeDistance(start,result)).toBeLessThanOrEqual(routeDistance(start,stops));
    expect(elapsed).toBeLessThan(50);
  });
  it("geçersiz koordinatı reddeder",()=>expect(()=>optimizeRoute({...start,lat:91},[])).toThrow());
});
