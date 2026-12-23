-- Short-lived snapshots. Only explicitly selected fields can be disclosed.
create table if not exists public.workshop_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  profile_id uuid not null references public.business_profiles(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  kind text not null check (kind in ('job','survey')),
  title text not null check (char_length(title) between 1 and 160),
  state text check (char_length(state)<=120),
  balance numeric(14,2),
  image text check (length(image)<1500000 and image ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check (expires_at>created_at and expires_at<=created_at+interval '30 days'),
  revoked boolean not null default false,
  rating smallint check (rating between 1 and 5),
  check (kind='job' or (image is null and balance is null and state is null))
);
create index if not exists workshop_shares_profile on public.workshop_shares(owner_id,profile_id,created_at desc);
alter table public.workshop_shares enable row level security;
alter table public.workshop_shares force row level security;
revoke all on public.workshop_shares from public, anon, authenticated;
grant select,insert(profile_id,kind,title,state,balance,image,expires_at),update(revoked) on public.workshop_shares to authenticated;
drop policy if exists workshop_owner on public.workshop_shares;
create policy workshop_owner on public.workshop_shares for all to authenticated
 using (owner_id=(select auth.uid()) and exists (select 1 from public.business_profiles p where p.id=profile_id and p.team_id=(select auth.uid())))
 with check (owner_id=(select auth.uid()) and exists (select 1 from public.business_profiles p where p.id=profile_id and p.team_id=(select auth.uid()) and not coalesce(p.is_archived,false)));

create or replace function public.workshop_open(link uuid) returns jsonb language sql stable security definer
set search_path='' as $$
 select jsonb_build_object('kind',s.kind,'title',s.title,'state',s.state,'balance',s.balance,
 'image',s.image,'expires',s.expires_at,'answered',s.rating is not null)
 from public.workshop_shares s where s.token=link and not s.revoked and s.expires_at>now()
 and exists(select 1 from public.business_profiles p where p.id=s.profile_id and p.team_id=s.owner_id and not coalesce(p.is_archived,false))
 limit 1
$$;
create or replace function public.workshop_rate(link uuid, stars integer) returns boolean language sql volatile security definer
set search_path='' as $$
 with sent as (
 update public.workshop_shares s set rating=stars where s.token=link and s.kind='survey' and not s.revoked
 and s.expires_at>now() and s.rating is null and stars between 1 and 5
 and exists(select 1 from public.business_profiles p where p.id=s.profile_id and p.team_id=s.owner_id and not coalesce(p.is_archived,false))
 returning true)
 select exists(select 1 from sent)
$$;
revoke all on function public.workshop_open(uuid),public.workshop_rate(uuid,integer) from public;
grant execute on function public.workshop_open(uuid),public.workshop_rate(uuid,integer) to anon,authenticated;
