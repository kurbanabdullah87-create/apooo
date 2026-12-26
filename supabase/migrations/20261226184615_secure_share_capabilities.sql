begin;
lock table public.customer_offer_shares, public.workshop_shares in share row exclusive mode;
do $$ begin
  if exists (select 1 from public.customer_offer_shares where not revoked and expires_at > now())
     or exists (select 1 from public.workshop_shares where not revoked and expires_at > now()) then
    raise exception 'Active legacy share links exist; migration stopped';
  end if;
end $$;
alter table public.customer_offer_shares add column if not exists share_secret text not null default encode(extensions.gen_random_bytes(32), 'hex');
alter table public.workshop_shares add column if not exists share_secret text not null default encode(extensions.gen_random_bytes(32), 'hex');
create unique index if not exists customer_offer_shares_secret_idx on public.customer_offer_shares(share_secret);
create unique index if not exists workshop_shares_secret_idx on public.workshop_shares(share_secret);
create or replace function public.protect_share_secret() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.share_secret := encode(extensions.gen_random_bytes(32), 'hex');
  elsif new.share_secret is distinct from old.share_secret then
    raise exception 'Share secret cannot be changed' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.protect_share_secret() from public, anon, authenticated;
drop trigger if exists protect_offer_share_secret on public.customer_offer_shares;
create trigger protect_offer_share_secret before insert or update on public.customer_offer_shares for each row execute function public.protect_share_secret();
drop trigger if exists protect_workshop_share_secret on public.workshop_shares;
create trigger protect_workshop_share_secret before insert or update on public.workshop_shares for each row execute function public.protect_share_secret();

create or replace function public.share_read_offer(secret text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'title', left(s.snapshot->>'title',160), 'customer', null,
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'description',left(x->>'description',300),
      'quantity',case when jsonb_typeof(x->'quantity')='number' then x->'quantity' else 'null'::jsonb end,
      'unitPrice',case when jsonb_typeof(x->'unitPrice')='number' then x->'unitPrice' else 'null'::jsonb end))
      from jsonb_array_elements(case when jsonb_typeof(s.snapshot->'items')='array' then s.snapshot->'items' else '[]'::jsonb end) x),'[]'::jsonb),
    'total',case when jsonb_typeof(s.snapshot->'total')='number' then s.snapshot->'total' else 'null'::jsonb end,
    'valid_until',s.snapshot->>'valid_until','decision',s.decision,'expires',s.expires_at)
  from public.customer_offer_shares s
  where secret ~ '^[0-9a-f]{64}$' and s.share_secret=secret and not s.revoked and s.expires_at>now()
$$;
create or replace function public.share_decide_offer(secret text, choice text, signer text) returns boolean
language sql security definer set search_path = '' as $$
  with changed as (
    update public.customer_offer_shares s set decision=choice,responder=left(btrim(signer),160),decided_at=now()
    where secret ~ '^[0-9a-f]{64}$' and s.share_secret=secret and not s.revoked and s.expires_at>now()
      and s.decision is null and choice in ('approved','rejected') and char_length(btrim(signer)) between 1 and 160
    returning 1
  ) select exists(select 1 from changed)
$$;
create or replace function public.share_read_workshop(secret text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kind',s.kind,'title',left(s.title,160),'state',left(s.state,120),'balance',s.balance,
    'image',case when s.image like 'data:image/jpeg;base64,%' and length(s.image)<=4000000 then s.image else null end,
    'expires',s.expires_at,'answered',s.rating is not null)
  from public.workshop_shares s
  where secret ~ '^[0-9a-f]{64}$' and s.share_secret=secret and not s.revoked and s.expires_at>now()
    and exists(select 1 from public.business_profiles p where p.id=s.profile_id and p.team_id=s.owner_id and not coalesce(p.is_archived,false))
  limit 1
$$;
create or replace function public.share_submit_workshop(secret text, stars integer, message text) returns boolean
language sql security definer set search_path = '' as $$
  with changed as (
    update public.workshop_shares s set rating=stars,feedback=nullif(btrim(left(coalesce(message,''),2000)),'')
    where secret ~ '^[0-9a-f]{64}$' and s.share_secret=secret and s.kind='survey' and not s.revoked
      and s.expires_at>now() and s.rating is null and stars between 1 and 5
      and exists(select 1 from public.business_profiles p where p.id=s.profile_id and p.team_id=s.owner_id and not coalesce(p.is_archived,false))
    returning 1
  ) select exists(select 1 from changed)
$$;
revoke all on function public.workshop_feedback(uuid,integer,text), public.open_customer_offer(uuid),
  public.decide_customer_offer(uuid,text,text), public.workshop_open(uuid), public.workshop_rate(uuid,integer)
  from public, anon, authenticated;
grant execute on function public.workshop_feedback(uuid,integer,text), public.open_customer_offer(uuid),
  public.decide_customer_offer(uuid,text,text), public.workshop_open(uuid), public.workshop_rate(uuid,integer) to service_role;
revoke all on function public.share_read_offer(text), public.share_decide_offer(text,text,text),
  public.share_read_workshop(text), public.share_submit_workshop(text,integer,text) from public, anon, authenticated;
grant execute on function public.share_read_offer(text), public.share_decide_offer(text,text,text),
  public.share_read_workshop(text), public.share_submit_workshop(text,integer,text) to service_role;
commit;
