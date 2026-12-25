import { describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { Blob as NodeBlob } from "node:buffer";

vi.stubGlobal("crypto", webcrypto);
vi.stubGlobal("Blob", NodeBlob);

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/security/cryptoVault", () => ({ encryptUserCache: vi.fn(), decryptUserCache: vi.fn() }));
vi.mock("@/lib/backup-extras", () => ({ collectExtras: vi.fn(), restoreExtras: vi.fn() }));
vi.mock("@/lib/bank", () => ({ readBankForAccountBackup: vi.fn(), mergeBankFromAccountBackup: vi.fn() }));
import { exportBackup, importBackup, type Backup } from "@/lib/account-backup";

const sample:Backup={version:1,user:"test-user",created:"2026-01-01T00:00:00Z",
  rows:{customers:[{id:"sample",name:"İşletme"}],work_records:[],transactions:[],expenses:[]},
  omissions:["Korumalı kayıtlar"]};
describe("şifreli hesap yedeği",()=>{
  it("veriyi ve eksik kapsam bilgisini korur",async()=>{
    const file=await exportBackup(sample,"test-parolasi-123");
    expect(await importBackup(file,"test-parolasi-123")).toEqual(sample);
    await expect(importBackup(file,"yanlis-parola-123")).rejects.toThrow();
  });
  it("değiştirilmiş dosyayı reddeder",async()=>{
    const bytes=new Uint8Array(await (await exportBackup(sample,"test-parolasi-123")).arrayBuffer());
    bytes[bytes.length-1]=(bytes[bytes.length-1]??0)^1;
    await expect(importBackup(new Blob([bytes]),"test-parolasi-123")).rejects.toThrow();
  });
});
