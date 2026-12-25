-- Legacy entitlement helpers remain callable for older clients.
-- Tenant ownership and row-level policies continue to apply.
create or replace function public.has_full_access()
returns boolean language sql stable security definer set search_path = ''
as $$ select auth.uid() is not null $$;

create or replace function public.has_module_access(_feature text)
returns boolean language sql stable security definer set search_path = ''
as $$ select auth.uid() is not null $$;

-- Free access must never grant workspace-owner privileges to team members.
create or replace function public.is_team_usta()
returns boolean language sql stable security definer set search_path = ''
as $$ select auth.uid() is not null and public.current_team() = auth.uid() $$;

create or replace function public.bill_job(_job_id uuid)
returns uuid language plpgsql security definer set search_path = 'public'
as $$
declare j public.work_records; c public.customers; result uuid; seconds numeric; amount numeric;
begin
  if auth.uid() is null then raise exception 'Yetkisiz'; end if;
  select * into j from public.work_records
    where id=_job_id and team_id=public.current_team() and kind='job'
      and (owner_id=auth.uid() or public.is_team_usta()) for update;
  if j.id is null then raise exception 'İş bulunamadı'; end if;
  select id into result from public.transactions where job_record_id=j.id and team_id=public.current_team();
  if result is not null then return result; end if;
  select * into c from public.customers where id=(j.payload->>'customer_id')::uuid and team_id=public.current_team();
  if c.id is null then raise exception 'Müşteri seçin'; end if;
  seconds:=coalesce((j.payload->>'seconds')::numeric,0);
  if j.payload->>'started_at' is not null then
    seconds:=seconds+greatest(0,extract(epoch from now()-(j.payload->>'started_at')::timestamptz));
  end if;
  amount:=case when coalesce((j.payload->>'hourly_rate')::numeric,0)>0
    then round(seconds/3600*(j.payload->>'hourly_rate')::numeric,2)
    else coalesce((j.payload->>'price')::numeric,0) end;
  if amount<=0 then raise exception 'İş tutarı sıfır olamaz'; end if;
  insert into public.transactions(customer_id,kind,amount,description,material_cost,vat_rate,job_record_id)
    values(c.id,'debt',amount,j.payload->>'title',coalesce((j.payload->>'material_cost')::numeric,0),coalesce((j.payload->>'vat_rate')::smallint,0),j.id)
    returning id into result;
  update public.work_records set payload=payload||jsonb_build_object('status','Tamamlandı','seconds',seconds,'started_at',null,'billed',true),updated_at=now() where id=j.id;
  return result;
end;
$$;
