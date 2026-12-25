create schema if not exists savings_private;
revoke all on schema savings_private from public, anon;
grant usage on schema savings_private to authenticated;

create table public.shared_savings_goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  target_minor bigint not null check (target_minor between 1 and 1000000000000),
  target_date date not null,
  currency text not null check (currency in ('TRY','USD','EUR','GBP','XAU_GRAM')),
  created_at timestamptz not null default now()
);
create table public.shared_savings_members (
  goal_id uuid not null references public.shared_savings_goals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (goal_id,user_id)
);
create table public.shared_savings_movements (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.shared_savings_goals(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  amount_minor bigint not null check (amount_minor between 1 and 1000000000000),
  direction text not null check (direction in ('deposit','withdraw')),
  created_at timestamptz not null default now()
);
create index on public.shared_savings_movements(goal_id,created_at);
create index on public.shared_savings_members(user_id);
create table savings_private.invites (
  token_hash bytea primary key,
  goal_id uuid not null references public.shared_savings_goals(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);
alter table public.shared_savings_goals enable row level security;
alter table public.shared_savings_members enable row level security;
alter table public.shared_savings_movements enable row level security;
alter table savings_private.invites enable row level security;
revoke all on public.shared_savings_goals, public.shared_savings_members, public.shared_savings_movements from public, anon, authenticated;
revoke all on savings_private.invites from public, anon, authenticated;
grant select on public.shared_savings_goals, public.shared_savings_members, public.shared_savings_movements to authenticated;
grant insert(name,target_minor,target_date,currency) on public.shared_savings_goals to authenticated;

create function savings_private.can_access(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    exists(select 1 from public.shared_savings_goals where id=g and owner_id=auth.uid())
    or exists(select 1 from public.shared_savings_members where goal_id=g and user_id=auth.uid())
  )
$$;
revoke all on function savings_private.can_access(uuid) from public, anon;
grant execute on function savings_private.can_access(uuid) to authenticated;
create policy goal_read on public.shared_savings_goals for select to authenticated
  using (owner_id=(select auth.uid()) or savings_private.can_access(id));
create policy goal_create on public.shared_savings_goals for insert to authenticated
  with check (owner_id=(select auth.uid()));
create policy member_read on public.shared_savings_members for select to authenticated
  using (savings_private.can_access(goal_id));
create policy movement_read on public.shared_savings_movements for select to authenticated
  using (savings_private.can_access(goal_id));

create function public.create_savings_invite(g uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare token text;
begin
  if auth.uid() is null or not exists(select 1 from public.shared_savings_goals where id=g and owner_id=auth.uid()) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  token := gen_random_uuid()::text || gen_random_uuid()::text;
  insert into savings_private.invites(token_hash,goal_id,expires_at)
    values (sha256(convert_to(token,'UTF8')),g,now()+interval '7 days');
  return token;
end $$;
create function public.accept_savings_invite(token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  if auth.uid() is null or token is null or char_length(token)<>72 then
    raise exception 'Invalid invitation';
  end if;
  update savings_private.invites set used_at=now()
    where token_hash=sha256(convert_to(token,'UTF8')) and used_at is null and expires_at>now()
    returning goal_id into g;
  if g is null then raise exception 'Invalid or expired invitation'; end if;
  insert into public.shared_savings_members(goal_id,user_id) values(g,auth.uid())
    on conflict do nothing;
  return g;
end $$;
create function public.add_shared_savings_movement(g uuid, amount bigint, direction_arg text) returns void
language plpgsql security definer set search_path = '' as $$
declare balance numeric;
begin
  if auth.uid() is null or not savings_private.can_access(g) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  if amount is null or amount not between 1 and 1000000000000 or direction_arg is null or direction_arg not in ('deposit','withdraw') then
    raise exception 'Invalid movement';
  end if;
  perform 1 from public.shared_savings_goals where id=g for update;
  select coalesce(sum(case when direction='deposit' then amount_minor else -amount_minor end),0)
    into balance from public.shared_savings_movements where goal_id=g;
  if direction_arg='withdraw' and amount>balance then raise exception 'Insufficient balance'; end if;
  insert into public.shared_savings_movements(goal_id,actor_id,amount_minor,direction)
    values(g,auth.uid(),amount,direction_arg);
end $$;
create function public.stop_savings_sharing(g uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.shared_savings_goals where id=g and owner_id=auth.uid()) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  delete from public.shared_savings_members where goal_id=g;
  delete from savings_private.invites where goal_id=g;
end $$;
revoke all on function public.create_savings_invite(uuid), public.accept_savings_invite(text),
  public.add_shared_savings_movement(uuid,bigint,text), public.stop_savings_sharing(uuid) from public, anon;
grant execute on function public.create_savings_invite(uuid), public.accept_savings_invite(text),
  public.add_shared_savings_movement(uuid,bigint,text), public.stop_savings_sharing(uuid) to authenticated;
