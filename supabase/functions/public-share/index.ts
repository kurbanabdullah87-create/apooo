const allowedOrigins = new Set([
  "https://sahav2full.vercel.app", "https://hav2full.vercel.app",
  "https://localhost", "http://localhost", "capacitor://localhost",
]);
const actions = new Set(["offer_open","offer_decide","workshop_open","workshop_feedback","workshop_rate"]);
function originAllowed(origin: string | null) {
  return !origin || allowedOrigins.has(origin) || /^http:\/\/localhost:\d+$/.test(origin);
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers: Record<string,string> = {
    "Content-Type":"application/json", "Cache-Control":"no-store", "Vary":"Origin",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Allow-Methods":"POST, OPTIONS",
  };
  if (origin && originAllowed(origin)) headers["Access-Control-Allow-Origin"]=origin;
  const reply = (status: number, result: unknown) => new Response(JSON.stringify(result), {status,headers});
  if (!originAllowed(origin)) return reply(403,{error:"origin_not_allowed"});
  if (req.method==="OPTIONS") return new Response(null,{status:204,headers});
  if (req.method!=="POST") return reply(405,{error:"method_not_allowed"});
  const url=Deno.env.get("SUPABASE_URL");
  const key=Deno.env.get(["SUPABASE","SERVICE","ROLE","KEY"].join("_"));
  if (!url || !key) return reply(503,{error:"unavailable"});
  async function rpc(name: string, body: Record<string,unknown>) {
    const res=await fetch(url+"/rest/v1/rpc/"+name,{
      method:"POST",headers:{apikey:key!,Authorization:"Bearer "+key,"Content-Type":"application/json"},
      body:JSON.stringify(body),signal:AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error("rpc_failed");
    return await res.json();
  }
  try {
    const signingKey=await crypto.subtle.importKey("raw",new TextEncoder().encode(key),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
    async function bucket(value: string) {
      const digest=new Uint8Array(await crypto.subtle.sign("HMAC",signingKey,new TextEncoder().encode(value)));
      return [...digest].map(x=>x.toString(16).padStart(2,"0")).join("");
    }
    const ip=(req.headers.get("x-forwarded-for")??"unknown").split(",").at(-1)?.trim().slice(0,100)??"unknown";
    for (const [value,max] of [["public-share:global",1000],["public-share:ip:"+ip,40]] as const) {
      if (await rpc("consume_api_rate_limit",{_bucket_key:await bucket(value),_max_attempts:max,_window_seconds:60})!==true)
        return reply(429,{error:"rate_limited"});
    }
    if (Number(req.headers.get("content-length")??0)>16384) return reply(413,{error:"too_large"});
    const reader=req.body?.getReader();
    if (!reader) return reply(400,{error:"invalid_request"});
    const chunks: Uint8Array[]=[]; let size=0;
    while (true) {
      const {done,value}=await reader.read(); if(done)break;
      size+=value.length; if(size>16384){await reader.cancel();return reply(413,{error:"too_large"});}
      chunks.push(value);
    }
    const bytes=new Uint8Array(size); let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    let input: Record<string,unknown>;
    try { input=JSON.parse(new TextDecoder().decode(bytes)); } catch { return reply(400,{error:"invalid_request"}); }
    if (!input || typeof input!=="object" || typeof input.action!=="string" || !actions.has(input.action)
        || typeof input.token!=="string" || !/^[0-9a-f]{64}$/.test(input.token))
      return reply(400,{error:"invalid_request"});
    const token=input.token;
    let result: unknown;
    if(input.action==="offer_open") result=await rpc("share_read_offer",{secret:token});
    else if(input.action==="workshop_open") result=await rpc("share_read_workshop",{secret:token});
    else if(input.action==="offer_decide") {
      if((input.choice!=="approved" && input.choice!=="rejected") || typeof input.signer!=="string" || !input.signer.trim() || input.signer.length>160)
        return reply(400,{error:"invalid_request"});
      result=await rpc("share_decide_offer",{secret:token,choice:input.choice,signer:input.signer.trim()});
    } else {
      if(!Number.isInteger(input.stars) || Number(input.stars)<1 || Number(input.stars)>5 ||
        (input.message!=null && (typeof input.message!=="string" || input.message.length>2000)))
        return reply(400,{error:"invalid_request"});
      result=await rpc("share_submit_workshop",{secret:token,stars:input.stars,message:input.message??""});
    }
    if(result==null) return reply(404,{error:"unavailable"});
    if(result===false) return reply(409,{error:"unavailable"});
    return reply(200,{result});
  } catch { return reply(503,{error:"unavailable"}); }
});
