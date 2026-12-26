import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
const base=process.env.SUPABASE_URL, service=process.env.SUPABASE_SERVICE_ROLE_KEY;
const anon=process.env.SUPABASE_ANON_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY;
if(!process.argv.includes("--run") || base!=="https://diaefnkygcbpbzrtmank.supabase.co" || !service || !anon)
  throw Error("Explicit production test and server credentials required");
const seedArg=process.argv.find(x=>x.startsWith("--seed="));
const seed=seedArg?JSON.parse(readFileSync(seedArg.slice(7),"utf8")):null;
const users=[];
function check(ok,label){if(!ok)throw Error(label);console.log("CHECK "+label+" PASS")}
async function req(path,{method="GET",token=anon,body,priv=false}={}){
  const key=priv?service:anon;
  const headers={apikey:key,"Content-Type":"application/json",Prefer:"return=representation",Origin:"https://sahav2full.vercel.app"};
  if(token && !token.startsWith("sb_publishable_"))headers.Authorization="Bearer "+token;
  const res=await fetch(base+path,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
  let data=null;try{data=await res.json()}catch{}
  return {ok:res.ok,status:res.status,data};
}
const admin=(path,options={})=>req(path,{...options,token:service,priv:true});
const as=(u,path,options={})=>req(path,{...options,token:u.jwt});
const rpc=(u,name,body)=>as(u,"/rest/v1/rpc/"+name,{method:"POST",body});
const edge=(action,token,extra={})=>req("/functions/v1/public-share",{method:"POST",body:{action,token,...extra}});
async function create(credentials){
  const email=credentials?.email??("share-check-"+randomUUID()+"@example.com");
  const password=credentials?.password??randomBytes(32).toString("base64url");
  if(!/^(share-check-|browser-check-)[a-f0-9-]+@example[.]com$/.test(email))throw Error("Invalid test email");
  const c=await admin("/auth/v1/admin/users",{method:"POST",body:{email,password,email_confirm:true}});
  const id=c.data?.user?.id??c.data?.id;
  check(c.ok&&!!id,"test_account_created");
  const u={id,email};users.push(u);
  const login=await req("/auth/v1/token?grant_type=password",{method:"POST",body:{email,password}});
  if(!login.ok){
    const message=String(login.data?.msg??login.data?.message??login.data?.error_description??"").toLowerCase();
    const reason=message.includes("disabled")?"disabled":message.includes("confirm")?"unconfirmed":message.includes("invalid login")?"invalid_credentials":"other";
    const code=String(login.data?.error_code??login.data?.error??"unknown").replace(/[^a-z0-9_]/gi,"").slice(0,40);
    console.log("CHECK password_login_http_"+login.status+"_"+reason+"_"+code);
    const link=await admin("/auth/v1/admin/generate_link",{method:"POST",body:{type:"magiclink",email}});
    const hash=link.data?.hashed_token??link.data?.properties?.hashed_token;
    check(link.ok&&!!hash,"test_magic_link");
    const verified=await req("/auth/v1/verify",{method:"POST",body:{type:"magiclink",token_hash:hash}});
    check(verified.ok&&!!verified.data?.access_token,"test_session");u.jwt=verified.data.access_token;
  } else { check(!!login.data?.access_token,"email_login");u.jwt=login.data.access_token; }
  return u;
}
async function remove(u){
  if(u.jwt){
    const d=await as(u,"/functions/v1/delete-account",{method:"POST",body:{}});
    if(d.ok&&d.data?.deleted){u.deleted=true;return true}
  }
  const d=await admin("/auth/v1/admin/users/"+u.id,{method:"DELETE"});
  if(d.ok)u.deleted=true;
  return false;
}
let success=false;
try{
  const a=await create(seed), b=await create();
  async function profile(u){
    const p=await as(u,"/rest/v1/business_profiles",{method:"POST",body:{team_id:u.id,name:"Share test",created_by:u.id}});
    check(p.ok&&!!p.data?.[0]?.id,"profile_created");return p.data[0].id;
  }
  const pa=await profile(a),pb=await profile(b);
  async function survey(u,p){
    const v=await as(u,"/rest/v1/workshop_shares",{method:"POST",body:{owner_id:u.id,profile_id:p,kind:"survey",title:"Test survey",expires_at:new Date(Date.now()+86400000).toISOString()}});
    check(v.ok&&!!v.data?.[0]?.share_secret,"survey_created");return v.data[0];
  }
  const sa=await survey(a,pa), sb=await survey(b,pb);
  const read=await edge("workshop_open",sa.share_secret);
  check(read.ok&&read.data?.result?.title==="Test survey"&&!JSON.stringify(read.data).includes(a.id),"valid_minimal_share");
  const other=await as(b,"/rest/v1/workshop_shares?id=eq."+sa.id);
  check(!other.ok||Array.isArray(other.data)&&other.data.length===0,"cross_user_hidden");
  const mutate=await as(b,"/rest/v1/workshop_shares?id=eq."+sa.id,{method:"PATCH",body:{revoked:true}});
  check(!mutate.ok||Array.isArray(mutate.data)&&mutate.data.length===0,"cross_user_write_denied");
  const invalid=await edge("workshop_open",randomBytes(32).toString("hex"));
  check(invalid.status===404,"random_token_denied");
  const list=await edge("list",sa.share_secret);
  check(list.status===400,"listing_denied");
  for(const [name,body] of [
    ["workshop_open",{link:randomUUID()}],["workshop_rate",{link:randomUUID(),stars:5}],
    ["workshop_feedback",{link:randomUUID(),stars:5,message:"test"}],
    ["open_customer_offer",{link:randomUUID()}],["decide_customer_offer",{link:randomUUID(),choice:"approved",signer:"test"}]
  ]){
    const x=await req("/rest/v1/rpc/"+name,{method:"POST",body});
    check([401,403].includes(x.status),"direct_"+name+"_denied");
  }
  const feedback=await edge("workshop_feedback",sa.share_secret,{stars:5,message:"Test"});
  check(feedback.ok&&feedback.data?.result===true,"survey_submit");
  const repeat=await edge("workshop_rate",sa.share_secret,{stars:4});
  check(repeat.status===409,"repeat_submit_denied");
  const expire=await admin("/rest/v1/workshop_shares?id=eq."+sb.id,{method:"PATCH",body:{
    created_at:new Date(Date.now()-2*86400000).toISOString(),expires_at:new Date(Date.now()-86400000).toISOString()}});
  check(expire.ok&&(await edge("workshop_open",sb.share_secret)).status===404,"expired_denied");
  const revoke=await as(a,"/rest/v1/workshop_shares?id=eq."+sa.id,{method:"PATCH",body:{revoked:true}});
  check(revoke.ok&&(await edge("workshop_open",sa.share_secret)).status===404,"revoked_denied");
  const work=await as(a,"/rest/v1/work_records",{method:"POST",body:{owner_id:a.id,kind:"shopping",payload:{
    _t:"offer",title:"Test offer",customer_name:"Test customer",valid_until:new Date(Date.now()+7*86400000).toISOString().slice(0,10),
    items_json:JSON.stringify([{description:"Item",quantity:2,unitPrice:50}]),total:100
  }}});
  check(work.ok&&!!work.data?.[0]?.id,"offer_record_created");
  const pub=await rpc(a,"publish_customer_offer",{offer:work.data[0].id});
  check(pub.ok&&typeof pub.data==="string","offer_published");
  const share=await as(a,"/rest/v1/customer_offer_shares?token=eq."+pub.data);
  const os=share.data?.[0];
  check(share.ok&&!!os?.share_secret,"offer_secret_owner_read");
  const offer=await edge("offer_open",os.share_secret);
  check(offer.ok&&offer.data?.result?.title==="Test offer"&&offer.data.result.customer===null&&!JSON.stringify(offer.data).includes(a.id),"offer_minimal");
  const decision=await edge("offer_decide",os.share_secret,{choice:"approved",signer:"Test"});
  check(decision.ok&&decision.data?.result===true,"offer_decision");
  const cancelled=await rpc(a,"revoke_customer_offer",{link:pub.data});
  check(cancelled.ok&&cancelled.data===true&&(await edge("offer_open",os.share_secret)).status===404,"offer_revoked");
  check(await remove(b),"account_deletion");
  const gone=await admin("/auth/v1/admin/users/"+b.id);
  check(gone.status===404,"auth_deleted");
  success=true;
} catch(e){console.log("CHECK FAILED "+(e instanceof Error?e.message:"unknown"));process.exitCode=1}
finally{
  for(const u of users)if(!u.deleted&&!(success&&seed&&u===users[0])){
    try{await remove(u)}catch{console.log("CHECK cleanup_failed");process.exitCode=1}
    if(!u.deleted){console.log("CHECK cleanup_failed");process.exitCode=1}
  }
}
