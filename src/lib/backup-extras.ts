import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const db=supabase as unknown as SupabaseClient;
type Row=Record<string,unknown>;
type Spec={columns:string;scope:"owner"|"team"|"actor"|"applicant";key?:string;readOnly?:boolean;generated?:string[]};
// Excludes credentials, authorization grants, sessions, invitations and payment tokens.
const specs:Record<string,Spec>={
  business_profiles:{scope:"team",columns:"id,name,description,logo_url,phone,currency,default_hourly_rate,working_hours,holidays,color,is_default,is_archived,created_by,created_at,updated_at"},
  debt_records:{scope:"owner",columns:"id,direction,name,description,total_amount,acquired_on,installment_count,interval_months,first_due_on,created_at,updated_at"},
  debt_installments:{scope:"owner",columns:"id,debt_id,installment_no,amount,due_on,paid_amount,paid_at"},
  debt_payments:{scope:"owner",columns:"id,debt_id,installment_id,amount,paid_on,note,created_at,receipt_no"},
  debt_payment_promises:{scope:"owner",columns:"id,debt_id,installment_id,amount,paid_amount,promised_on,note,status,fulfilled_payment_id,fulfilled_at,cancelled_at,created_at,updated_at",readOnly:true},
  budget_envelopes:{scope:"owner",columns:"id,profile_id,category,monthly_limit,carry_over,created_at,updated_at",generated:["profile_id","category"]},
  credit_card_records:{scope:"owner",columns:"id,record_kind,card_id,name,payload,created_at,updated_at"},
  message_templates:{scope:"team",columns:"id,title,body,created_at"},
  shared_savings_goals:{scope:"owner",columns:"id,owner_id,name,target_minor,target_date,currency,created_at",readOnly:true},
  shared_savings_movements:{scope:"actor",columns:"id,goal_id,actor_id,amount_minor,direction,created_at",readOnly:true},
  savings_roundup_rules:{scope:"owner",columns:"id,profile_id,goal_id,step_minor,enabled",generated:["profile_id"]},
  savings_roundups:{scope:"owner",key:"expense_id",columns:"expense_id,profile_id,goal_id,step_minor,amount_minor,created_at",readOnly:true},
  staff_leave_requests:{scope:"applicant",columns:"id,applicant_name,request_type,start_on,end_on,note,status,reviewed_at,created_at",readOnly:true},
  bank_accounts:{scope:"owner",columns:"id,bank_name,account_name,iban,account_no,type,balance,currency,color,credit_limit,interest_rate,archived,created_at,account_kind",readOnly:true},
  bank_transactions:{scope:"owner",columns:"id,account_id,date,description,counterparty,amount,type,direction,balance_after,reference,status,source,source_ref,archived,created_at,receipt_status",readOnly:true},
  bank_documents:{scope:"owner",columns:"id,account_id,transaction_id,kind,period_month,object_path,original_filename,official,created_at",readOnly:true},
};
export type BackupExtras={team:string;rows:Record<string,Row[]>;files:{bucket:"saha-media";path:string;type:string;data:string}[];omissions:string[]};
function encode(bytes:Uint8Array) {
  let s="";for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s);
}
function decode(s:string) {return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
async function teamFor(user:string) {
  const {data,error}=await db.from("profiles").select("team_id").eq("id",user).single();
  if(error||typeof data?.team_id!=="string")throw Error("Ekip bilgisi doğrulanamadı.");
  return data.team_id as string;
}
function mediaPaths(value:unknown,team:string,paths:Set<string>,depth=0) {
  if(depth>8)return;
  if(typeof value==="string"){
    if(value.startsWith(team+"/") && /^[a-zA-Z0-9_./-]+$/.test(value) && !value.includes("..") && value.split("/").length>=3)paths.add(value);
  } else if(Array.isArray(value)) for(const v of value)mediaPaths(v,team,paths,depth+1);
  else if(value&&typeof value==="object")for(const v of Object.values(value))mediaPaths(v,team,paths,depth+1);
}
export async function collectExtras(user:string,base:Record<string,Row[]>):Promise<BackupExtras> {
  const team=await teamFor(user),rows:Record<string,Row[]>={},omissions:string[]=[];
  for(const [table,spec] of Object.entries(specs)){
    const column=spec.scope==="owner"?"owner_id":spec.scope==="team"?"team_id":spec.scope==="actor"?"actor_id":"applicant_id";
    const value=spec.scope==="team"?team:user, list:Row[]=[];
    for(let i=0;i<10000;i+=500){
      const {data,error}=await db.from(table).select(spec.columns).eq(column,value).order(spec.key??"id").range(i,i+499);
      if(error)throw Error("Yedek okunamadı: "+table);
      const batch=(data??[]) as unknown as Row[];list.push(...batch);
      if(batch.length<500)break;
      if(i===9500)throw Error("Yedek sınırı aşıldı: "+table);
    }
    rows[table]=list;
    if(spec.readOnly&&list.length)omissions.push(table+" yalnız arşivlenir; yetki/paylaşım kayıtları otomatik geri yüklenmez.");
  }
  const paths=new Set<string>();mediaPaths(base,team,paths);mediaPaths(rows,team,paths);
  const files:BackupExtras["files"]=[];let total=0;
  for(const path of paths){
    const {data,error}=await supabase.storage.from("saha-media").download(path);
    if(error||!data)throw Error("Ek dosya okunamadı: "+path);
    total+=data.size;if(total>30*1024*1024)throw Error("Ek dosyalar 30 MB sınırını aşıyor.");
    files.push({bucket:"saha-media",path,type:data.type||"application/octet-stream",data:encode(new Uint8Array(await data.arrayBuffer()))});
  }
  return {team,rows,files,omissions};
}
export async function restoreExtras(user:string,extras:BackupExtras,phase:"before"|"after") {
  const team=await teamFor(user);let restored=0,failed=0,skipped=0;
  if(extras.team!==team)throw Error("Yedek farklı bir ekibe ait.");
  if(phase==="before"){
    for(const file of Array.isArray(extras.files)?extras.files:[]){
      if(file.bucket!=="saha-media"||!file.path.startsWith(team+"/")||file.path.includes("..")||file.data.length>42*1024*1024){failed++;continue;}
      try {
        const {error}=await supabase.storage.from("saha-media").upload(file.path,new Blob([decode(file.data)],{type:file.type}),{upsert:false});
        if(error){if(String(error.statusCode)==="409"||/already exists/i.test(error.message))skipped++;else failed++;}else restored++;
      }catch{failed++;}
    }
  }
  const tables=phase==="before"?["business_profiles"]:Object.keys(specs).filter(t=>t!=="business_profiles");
  for(const table of tables){
    const spec=specs[table];if(!spec)continue;
    const rows=extras.rows?.[table];if(!Array.isArray(rows)||rows.length>10000)continue;
    if(spec.readOnly){skipped+=rows.length;continue;}
    const key=spec.key??"id", scope=spec.scope==="team"?"team_id":"owner_id";
    const identity=(r:Row)=>spec.generated?JSON.stringify(spec.generated.map(k=>r[k]??null)):r[key];
    const {data,error}=await db.from(table).select(spec.generated?.join(",")??key).eq(scope,spec.scope==="team"?team:user).limit(10000);
    if(error){failed+=rows.length;continue;}
    const existing=new Set((data??[]).map(r=>identity(r as unknown as Row)));
    const allowed=spec.generated?(table==="budget_envelopes"?["profile_id","category","monthly_limit","carry_over"]:["profile_id","goal_id","step_minor","enabled"]):spec.columns.split(",").filter(c=>c!=="owner_id"&&c!=="created_by");
    for(const row of rows){
      if(!row||typeof row[key]!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(row[key]))||existing.has(identity(row))){skipped++;continue;}
      const clean=Object.fromEntries(allowed.filter(k=>row[k]!==undefined).map(k=>[k,row[k]]));
      if(!spec.generated)clean[scope]=spec.scope==="team"?team:user;
      if(table==="business_profiles")clean.created_by=user;
      const result=await db.from(table).insert(clean);
      if(result.error)failed++;else{restored++;existing.add(identity(row));}
    }
  }
  return {restored,failed,skipped};
}
