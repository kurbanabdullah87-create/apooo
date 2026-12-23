import { describe, expect, it } from "vitest";
import { betweenPositions, needsRebalance, isOverdue, rebalancePositions } from "./plan-task";
import { sameLogKey, weekDays, weeklyLogSummary } from "./site-log";
import { comparablePrices, normalizedPrice } from "./supplier-prices";
describe("saha araçları",()=>{
  it("görev sırası ve gecikme",()=>{
    expect(betweenPositions(1024,2048)).toBe(1536);
    expect(needsRebalance([1,1])).toBe(true);expect(rebalancePositions(2)).toEqual([1024,2048]);
    expect(isOverdue("2026-01-01","Devam","2026-01-02")).toBe(true);
    expect(isOverdue("2026-01-01","Bitti","2026-01-02")).toBe(false);
  });
  it("haftalık özet ve iş/gün anahtarı",()=>{
    const days=weekDays("2026-01-07");
    expect(days).toHaveLength(7);expect(days[0]).toBe("2026-01-05");
    expect(sameLogKey("a","2026-01-01")).toBe(sameLogKey("a","2026-01-01"));
    expect(weeklyLogSummary([{date:days[0]!,tasks:["a","b"]}],days)).toEqual({days:1,records:1,tasks:2});
  });
  it("eş birimleri ve son fiyatı karşılaştırır",()=>{
    expect(normalizedPrice(2,"g")).toEqual({unit:"kg",price:2000});
    const p=[{supplier:"a",item:"Boya",unit:"L",price:50,currency:"TRY",date:"2026-01-01"},
      {supplier:"a",item:"Boya",unit:"ml",price:.04,currency:"TRY",date:"2026-02-01"},
      {supplier:"b",item:"Boya",unit:"L",price:45,currency:"TRY",date:"2026-01-02"}];
    expect(comparablePrices(p,"boya","TRY","L").map(x=>x.supplier)).toEqual(["a","b"]);
  });
});
