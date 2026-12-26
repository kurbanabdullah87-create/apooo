import { useEffect, useState } from "react";
import { useMe } from "@/hooks/use-me";
import { exportBackup, importBackup, makeBackup, readAutoBackup, restoreMissing, saveAutoBackup, type Backup } from "@/lib/account-backup";
import { saveFile } from "@/lib/file-transfer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const enabledKey=(id:string)=>"saha-auto-backup-enabled:"+id;
function enabled(id:string){try{return localStorage.getItem(enabledKey(id))==="1";}catch{return false;}}
export function useAutomaticBackup(id:string|undefined) {
  useEffect(()=>{
    if(!id)return;
    let busy=false,active=true;
    const run=async()=>{
      if(busy||!active||!navigator.onLine||!enabled(id))return;
      busy=true;
      try {const old=await readAutoBackup(id);if(!old||Date.now()-Date.parse(old.created)>86400000)await saveAutoBackup(id);}
      catch{ /* Storage may be unavailable. */ } finally{busy=false;}
    };
    void run();const timer=window.setInterval(()=>void run(),3600000);
    window.addEventListener("saha-backup-settings",run);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener("saha-backup-settings",run);};
  },[id]);
}
export function BackupSettings() {
  const user=useMe().data?.id;
  const [auto,setAuto]=useState(()=>!!user&&enabled(user));
  const [pass,setPass]=useState(""),[bankPass,setBankPass]=useState(""),[preview,setPreview]=useState<Backup|null>(null),[busy,setBusy]=useState(false),[last,setLast]=useState("");
  useEffect(()=>{if(user){setAuto(enabled(user));void readAutoBackup(user).then(b=>setLast(b?.created||"")).catch(()=>{});}},[user,auto]);
  async function download(){
    if(!user)return;setBusy(true);
    try{const b=await makeBackup(user,{bankPassphrase:bankPass});const file=await exportBackup(b,pass);await saveFile(file,"yevmiye-yedek-"+b.created.slice(0,10)+".yvb",true);setPass("");setBankPass("");toast.success("Şifreli yedek hazır.");if(b.omissions?.length)toast.info("Bazı korumalı kayıtlar yalnız arşivlendi.");}
    catch(e){toast.error(e instanceof Error?e.message:"Yedek oluşturulamadı.");}finally{setBusy(false);}
  }
  async function open(file:File){
    setBusy(true);setPreview(null);
    try{const b=await importBackup(file,pass);if(b.user!==user)throw Error("Yedek başka hesaba ait.");setPreview(b);setPass("");}
    catch(e){toast.error(e instanceof Error?e.message:"Yedek açılamadı.");}finally{setBusy(false);}
  }
  async function restore(){
    if(!preview||!user)return;setBusy(true);
    try{const r=await restoreMissing(preview,user,bankPass);toast.info(r.restored+" geri yüklendi, "+r.skipped+" atlandı, "+r.failed+" başarısız.");setPreview(null);setBankPass("");}
    catch(e){toast.error(e instanceof Error?e.message:"Geri yüklenemedi.");}finally{setBusy(false);}
  }
  return <section className="space-y-3 rounded-2xl border bg-card p-4">
    <h2 className="font-semibold">Şifreli yedekleme</h2>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={auto} disabled={!user} onChange={e=>{if(!user)return;const on=e.target.checked;try{localStorage.setItem(enabledKey(user),on?"1":"0");setAuto(on);window.dispatchEvent(new Event("saha-backup-settings"));}catch{toast.error("Ayar kaydedilemedi.");}}}/>Uygulama açıkken günlük cihaz yedeği al</label>
    {last&&<p className="text-xs text-muted-foreground">Son cihaz yedeği · {new Date(last).toLocaleString("tr-TR")}</p>}
    <p className="text-xs text-muted-foreground">İş, cari, finans, ekip ve ek dosyalar şifrelenir. Yetki ve paylaşım kayıtları otomatik geri yüklenmez. Kasa parola korumalıysa kasa parolasını da girin.</p>
    <Input type="password" autoComplete="new-password" minLength={12} value={pass} onChange={e=>setPass(e.target.value)} placeholder="Yedek parolası (en az 12 karakter)" />
    <Input type="password" autoComplete="off" value={bankPass} onChange={e=>setBankPass(e.target.value)} placeholder="Kasa parolası (varsa)" />
    <div className="flex flex-wrap gap-2"><Button disabled={busy||!user||pass.length<12} onClick={()=>void download()}>Şifreli dosya indir</Button>
      <label className="cursor-pointer rounded-md border px-3 py-2 text-sm">Yedek aç<input type="file" accept=".yvb" className="sr-only" disabled={busy||!user||pass.length<12} onChange={e=>{const f=e.target.files?.[0];if(f)void open(f);e.target.value="";}}/></label></div>
    {auto&&<Button variant="outline" disabled={busy||!user} onClick={()=>{if(user)void readAutoBackup(user).then(b=>{if(b)setPreview(b);else toast.info("Henüz cihaz yedeği yok.");});}}>Cihaz yedeğini incele</Button>}
    {preview&&<div className="space-y-2 rounded-xl border p-3"><p>{new Date(preview.created).toLocaleString("tr-TR")} · {Object.values(preview.rows).reduce((n,r)=>n+r.length,0)} kayıt</p>
      {preview.omissions?.map((item,i)=><p key={i} className="text-xs text-amber-700 dark:text-amber-300">{item}</p>)}
      <p className="text-xs">Yalnız eksik kayıtlar eklenir. Mevcut kayıtlar değiştirilmez.</p>
      <Button disabled={busy} onClick={()=>void restore()}>Eksik kayıtları geri yükle</Button><Button variant="ghost" onClick={()=>setPreview(null)}>Vazgeç</Button></div>}
  </section>;
}
