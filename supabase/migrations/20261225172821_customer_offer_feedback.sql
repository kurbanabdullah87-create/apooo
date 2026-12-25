alter table public.workshop_shares add column feedback text check (char_length(feedback)<=2000);

create function public.workshop_feedback(link uuid, stars integer, message text) returns boolean
language sql volatile security definer set search_path='' as $$
 with sent as (
  update public.workshop_shares s set rating=stars, feedback=nullif(btrim(left(coalesce(message,''),2000)),'')
  where s.token=link and s.kind='survey' and not s.revoked and s.expires_at>now()
   and s.rating is null and stars between 1 and 5
   and exists(select 1 from public.business_profiles p where p.id=s.profile_id and p.team_id=s.owner_id and not coalesce(p.is_archived,false))
  returning true
 ) select exists(select 1 from sent)
$$;
create table public.customer_offer_shares (
 id uuid primary key default gen_random_uuid(),
 token uuid not null unique default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 offer_id uuid not null references public.work_records(id) on delete cascade,
 snapshot jsonb not null,
 expires_at timestamptz not null,
 decision text check (decision in ('approved','rejected')),
 responder text check (char_length(responder)<=160),
 decided_at timestamptz,
 revoked boolean not null default false,
 created_at timestamptz not null default now()
);
create index on public.customer_offer_shares(owner_id,offer_id,created_at desc);
alter table public.customer_offer_shares enable row level security;
revoke all on public.customer_offer_shares from public,anon,authenticated;
grant select on public.customer_offer_shares to authenticated;
create policy offer_share_owner on public.customer_offer_shares for select to authenticated
 using (owner_id=(select auth.uid()));
create function public.publish_customer_offer(offer uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare w public.work_records%rowtype; items jsonb; token_out uuid;
begin
 if auth.uid() is null then raise exception 'Access denied' using errcode='42501'; end if;
 select * into w from public.work_records where id=offer and owner_id=auth.uid()
  and team_id=public.current_team() and kind='shopping' and payload->>'_t'='offer';
 if not found then raise exception 'Access denied' using errcode='42501'; end if;
 if coalesce(w.payload->>'valid_until','') !~ '^\d{4}-\d{2}-\d{2}$' or (w.payload->>'valid_until')::date < current_date then
  raise exception 'Offer expired';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('description',left(x->>'description',300),
  'quantity',x->'quantity','unitPrice',x->'unitPrice')),'[]'::jsonb)
  into items from jsonb_array_elements(coalesce(nullif(w.payload->>'items_json',''),'[]')::jsonb) x;
 insert into public.customer_offer_shares(owner_id,offer_id,snapshot,expires_at)
 values(auth.uid(),offer,jsonb_build_object('title',left(w.payload->>'title',160),
  'customer',left(w.payload->>'customer_name',160),'items',items,'total',w.payload->'total',
  'valid_until',w.payload->>'valid_until'),least(now()+interval '7 days',((w.payload->>'valid_until')::date+1)::timestamptz)) returning token into token_out;
 return token_out;
end $$;
create function public.open_customer_offer(link uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select snapshot || jsonb_build_object('decision',decision,'expires',expires_at)
 from public.customer_offer_shares where token=link and not revoked and expires_at>now()
$$;
create function public.decide_customer_offer(link uuid, choice text, signer text) returns boolean
language sql volatile security definer set search_path='' as $$
 with sent as (
  update public.customer_offer_shares set decision=choice,responder=left(btrim(signer),160),decided_at=now()
  where token=link and not revoked and expires_at>now() and decision is null
   and choice in ('approved','rejected') and char_length(btrim(signer)) between 1 and 160
  returning true
 ) select exists(select 1 from sent)
$$;
create function public.revoke_customer_offer(link uuid) returns boolean
language sql volatile security definer set search_path='' as $$
 with sent as (update public.customer_offer_shares set revoked=true
  where token=link and owner_id=auth.uid() returning true) select exists(select 1 from sent)
$$;
revoke all on function public.workshop_feedback(uuid,integer,text),public.publish_customer_offer(uuid),
 public.open_customer_offer(uuid),public.decide_customer_offer(uuid,text,text),public.revoke_customer_offer(uuid) from public,anon,authenticated;
grant execute on function public.workshop_feedback(uuid,integer,text),public.open_customer_offer(uuid),
 public.decide_customer_offer(uuid,text,text) to anon,authenticated;
grant execute on function public.publish_customer_offer(uuid),public.revoke_customer_offer(uuid) to authenticated;
