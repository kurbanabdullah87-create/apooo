import { describe, expect, it } from "vitest";
import { fillContractTemplate } from "./contract-templates";
describe("belge şablonu",()=>{
  it("alanları doldurur ve boş alanları düzenleme için bırakır",()=>{
    expect(fillContractTemplate("{müşteri} · {iş} · {tutar}",{"müşteri":"Ahmet","iş":"Boya"})).toBe("Ahmet · Boya · {tutar}");
  });
});
