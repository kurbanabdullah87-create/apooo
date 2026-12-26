import { useState, type FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { todayISO } from "@/lib/finance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const db=supabase as unknown as SupabaseClient;
type Leave={id:string;applicant_id:string;applicant_name:string;request_type:string;start_on:string;end_on:string;note:string|null;status:string};
export function StaffLeaveRequests(){
  const me=useMe().data, qc=useQueryClient(), key=["staff-leave",me?.id];
  const query=useQuery({queryKey:key,enabled:!!me?.id,queryFn:async()=>{
    const {data,error}=await db.from("staff_leave_requests").select("*").order("created_at",{ascending:false});
    if(error)throw error;return data as Leave[];
  }});
  const action=useMutation({mutationFn:async({fn,args}:{fn:string;args:Record<string,string>})=>{
    const {data,error}=await db.rpc(fn,args);if(error||data===false)throw error||Error("İşlem yapılamadı.");return data;
  },onSuccess:()=>{void qc.invalidateQueries({queryKey:key});toast.success("İzin kaydı güncellendi.");},
    onError:()=>toast.error("Talep işlenemedi. Tarih çakışmasını ve yetkinizi kontrol edin.")});
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget,v=new FormData(form);
    const first=String(v.get("first")||""),last=String(v.get("last")||"");
    if(!first||last<first){toast.error("Geçerli tarih aralığı seçin.");return;}
    try{await action.mutateAsync({fn:"submit_staff_leave",args:{typ:String(v.get("type")),first_day:first,last_day:last,message:String(v.get("note")||"")}});form.reset();}catch{ /* Mutation reports the error. */ }
  }
  const labels:Record<string,string>={pending:"Bekliyor",approved:"Onaylandı",rejected:"Reddedildi",cancelled:"İptal"};
  return <details className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">İzin ve rapor talepleri</summary>
    <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">Tür<select name="type" className="h-10 rounded-md border bg-background px-2"><option value="leave">İzin</option><option value="medical">Rapor</option></select></label>
      <label className="grid gap-1 text-sm">Başlangıç<Input name="first" type="date" defaultValue={todayISO()} required/></label>
      <label className="grid gap-1 text-sm">Bitiş<Input name="last" type="date" defaultValue={todayISO()} required/></label>
      <label className="grid gap-1 text-sm">Not (isteğe bağlı)<Input name="note" maxLength={1000} placeholder="Sağlık tanısı yazmayın"/></label>
      <Button disabled={action.isPending} type="submit">Talep gönder</Button>
    </form>
    {query.isError&&<p role="alert">Talepler yüklenemedi.</p>}
    <div className="mt-4 space-y-2">{query.data?.map(r=><article key={r.id} className="space-y-2 rounded-xl border p-3 text-sm">
      <strong>{r.applicant_name}</strong> · {r.request_type==="medical"?"Rapor":"İzin"} · {labels[r.status]}<p>{r.start_on} – {r.end_on}</p>{r.note&&<p>{r.note}</p>}
      {r.status==="pending"&&<div className="flex gap-2">{r.applicant_id===me?.id?<Button size="sm" variant="outline" disabled={action.isPending} onClick={()=>action.mutate({fn:"cancel_staff_leave",args:{request_id:r.id}})}>İptal et</Button>
      :me?.isUsta&&(["approved","rejected"] as const).map(d=><Button key={d} size="sm" variant="outline" disabled={action.isPending} onClick={()=>action.mutate({fn:"review_staff_leave",args:{request_id:r.id,decision:d}})}>{d==="approved"?"Onayla":"Reddet"}</Button>)}</div>}
    </article>)}</div>
  </details>;
}
