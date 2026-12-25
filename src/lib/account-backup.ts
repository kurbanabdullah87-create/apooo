import type { SupabaseClient } from "@supabase/supabase-js";
import { get, set } from "idb-keyval";
import { supabase } from "@/integrations/supabase/client";
import { decryptUserCache, encryptUserCache } from "@/lib/security/cryptoVault";
import { collectExtras, restoreExtras, type BackupExtras } from "@/lib/backup-extras";
import { readBankForAccountBackup, mergeBankFromAccountBackup } from "@/lib/bank";

const db=supabase as unknown as SupabaseClient;
const tables=["customers","work_records","transactions","expenses"] as const;
type Table=typeof tables[number];
type Row=Record<string,unknown>;
type BankSnapshot=NonNullable<Awaited<ReturnType<typeof readBankForAccountBackup>>>;
export type Backup={version:1;user:string;created:string;rows:Record<Table,Row[]>;extras?:BackupExtras;bank?:BankSnapshot|null;omissions?:string[]};
const fields:Record<Table,string[]>={
  customers:["id","name","email","phone","address","rating","notes","credit_limit","payment_due_days","is_blocked","latitude","longitude","created_at"],
  work_records:["id","owner_id","kind","payload","profile_id","created_at","updated_at"],
  transactions:["id","customer_id","kind","amount","occurred_on","description","material_cost","vat_rate","method","job_record_id","profile_id","created_at"],
  expenses:["id","category","amount","description","occurred_on","receipt_photo_url","job_record_id","profile_id","created_at"],
};
export async function makeBackup(user:string,options:{bankPassphrase?:string;automatic?:boolean;coreOnly?:boolean}={}):Promise<Backup> {
  const {data:{user:current},error}=await supabase.auth.getUser();
  if(error||current?.id!==user) throw Error("Oturum doğrulanamadı.");
  const rows={} as Record<Table,Row[]>;
  for(const table of tables){
    const all:Row[]=[];
    for(let from=0;from<10000;from+=500){
      let q=db.from(table).select("*").order("id").range(from,from+499);
      if(table==="work_records") q=q.eq("owner_id",user);
      const r=await q;if(r.error)throw r.error;
      const batch=(r.data||[]) as Row[];all.push(...batch);
      if(batch.length<500)break;
      if(from===9500)throw Error("Yedek boyut sınırı aşıldı.");
    }
    rows[table]=all;
  }
  const backup:Backup={version:1,user,created:new Date().toISOString(),rows};
  if(options.coreOnly)return backup;
  backup.extras=await collectExtras(user,rows);
  backup.omissions=[...backup.extras.omissions];
  try { backup.bank=await readBankForAccountBackup(user,options.bankPassphrase); }
  catch(error) {
    if(!options.automatic)throw error;
    backup.omissions.push("Kasa kilitli olduğu için cihaz yedeğine eklenmedi.");
  }
  return backup;
}
const autoKey=(user:string)=>"saha-auto-backup:"+user;
export async function readAutoBackup(user:string) {
  const stored=await get<unknown>(autoKey(user));
  return stored?decryptUserCache<Backup>(user,stored):undefined;
}
export async function saveAutoBackup(user:string) {
  const snapshot=await makeBackup(user,{automatic:true});
  await set(autoKey(user),await encryptUserCache(user,snapshot));
  return snapshot;
}
const magic=new TextEncoder().encode("YVB1");
async function derive(pass:string,salt:Uint8Array<ArrayBuffer>) {
  if(pass.length<12)throw Error("En az 12 karakterli yedek parolası girin.");
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(pass),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},key,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
export async function exportBackup(backup:Backup,pass:string) {
  if(new TextEncoder().encode(JSON.stringify(backup)).byteLength>48*1024*1024)throw Error("Yedek 48 MB sınırını aşıyor.");
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const body=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:magic},await derive(pass,salt),new TextEncoder().encode(JSON.stringify(backup)));
  return new Blob([magic,salt,iv,body],{type:"application/octet-stream"});
}
export async function importBackup(file:Blob,pass:string):Promise<Backup> {
  if(file.size<48||file.size>64*1024*1024)throw Error("Geçersiz yedek boyutu.");
  const b=await file.arrayBuffer(),bytes=new Uint8Array(b);
  if(new TextDecoder().decode(bytes.slice(0,4))!=="YVB1")throw Error("Geçersiz yedek.");
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:b.slice(20,32),additionalData:magic},await derive(pass,bytes.slice(4,20)),b.slice(32));
  const value=JSON.parse(new TextDecoder().decode(plain)) as Backup;
  if(value.version!==1||typeof value.user!=="string"||!value.rows||tables.some(t=>!Array.isArray(value.rows[t])||value.rows[t].length>10000))throw Error("Geçersiz yedek içeriği.");
  return value;
}
export async function restoreMissing(backup:Backup,user:string,bankPassphrase="") {
  if(backup.user!==user)throw Error("Yedek başka hesaba ait.");
  const current=await makeBackup(user,{coreOnly:true});let restored=0,failed=0,skipped=0;
  if(backup.extras){const r=await restoreExtras(user,backup.extras,"before");restored+=r.restored;failed+=r.failed;skipped+=r.skipped;}
  for(const table of tables){
    const existing=new Set(current.rows[table].map(r=>r.id));
    for(const row of backup.rows[table]){
      if(!row||typeof row.id!=="string"||!/^[0-9a-f-]{36}$/i.test(row.id)||existing.has(row.id)||(table==="work_records"&&row.owner_id!==user)){skipped++;continue;}
      const clean=Object.fromEntries(fields[table].filter(k=>row[k]!==undefined).map(k=>[k,row[k]]));
      const {error}=await db.from(table).insert(clean);
      if(error)failed++;else{restored++;existing.add(row.id);}
    }
  }
  if(backup.extras){const r=await restoreExtras(user,backup.extras,"after");restored+=r.restored;failed+=r.failed;skipped+=r.skipped;}
  if(backup.bank){
    try {const r=await mergeBankFromAccountBackup(user,backup.bank,bankPassphrase);restored+=r.accounts+r.movements;}
    catch {failed++;}
  }
  return {restored,failed,skipped};
}
