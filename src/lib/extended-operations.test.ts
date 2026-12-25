import { describe, expect, it } from "vitest";
import { currencyTotals, fillMessage, scheduleOverlaps, sixMonthForecast, suggestedJobPrice, taxReserve, unusualExpense } from "./extended-operations";
describe("ek operasyon hesapları",()=>{
 it("para birimlerini ayırır",()=>expect(currencyTotals([{currency:"TRY",amount:100,direction:"asset"},{currency:"USD",amount:5,direction:"debt"}])).toEqual({TRY:100,USD:-5}));
 it("tahmin ve rezerv hesaplar",()=>{expect(sixMonthForecast([{month:"2026-01",income:100,expense:40}])?.net).toBe(60);expect(taxReserve(100,30,1000,20)).toEqual({vat:70,income:200,total:270});});
 it("aykırı gideri ve yeterli fiyat geçmişini doğrular",()=>{expect(unusualExpense(900,[100,100,100,100,100])).toBe(true);expect(suggestedJobPrice([{price:120,cost:100},{price:150,cost:100},{price:130,cost:100}],200)).toBe(260);});
 it("vardiya sınırı ve mesajı işler",()=>{expect(scheduleOverlaps({start:1,end:3},{start:3,end:4})).toBe(false);expect(fillMessage("Merhaba {name}",{name:"Ali"})).toBe("Merhaba Ali");});
});
