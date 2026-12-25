create table public.savings_roundup_rules (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  team_id uuid not null default public.current_team(),
  profile_id uuid references public.business_profiles(id) on delete cascade,
  goal_id uuid not null references public.work_records(id) on delete cascade,
  step_minor bigint not null check (step_minor between 1 and 100000000),
  enabled boolean not null default true,
  unique nulls not distinct (owner_id,team_id,profile_id)
);
create table public.savings_roundups (
  expense_id uuid primary key references public.expenses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  team_id uuid not null,
  profile_id uuid,
  goal_id uuid not null references public.work_records(id) on delete cascade,
  step_minor bigint not null check (step_minor between 1 and 100000000),
  amount_minor bigint not null check (amount_minor >= 0 and amount_minor < step_minor),
  created_at timestamptz not null default now()
);
create index on public.savings_roundups(owner_id,profile_id,goal_id);
alter table public.savings_roundup_rules enable row level security;
alter table public.savings_roundups enable row level security;
revoke all on public.savings_roundup_rules,public.savings_roundups from public,anon,authenticated;
grant select on public.savings_roundup_rules,public.savings_roundups to authenticated;
grant insert(profile_id,goal_id,step_minor,enabled),update(goal_id,step_minor,enabled)
  on public.savings_roundup_rules to authenticated;
create policy roundup_rule_read on public.savings_roundup_rules for select to authenticated
  using (owner_id=(select auth.uid()) and team_id=public.current_team());
create policy roundup_rule_insert on public.savings_roundup_rules for insert to authenticated
  with check (owner_id=(select auth.uid()) and team_id=public.current_team() and exists (
    select 1 from public.work_records w where w.id=goal_id and w.owner_id=(select auth.uid())
      and w.team_id=public.current_team() and w.profile_id is not distinct from savings_roundup_rules.profile_id
      and w.kind='shopping' and w.payload->>'_t'='savings_goal' and w.payload->>'currency'='TRY'
  ));
create policy roundup_rule_update on public.savings_roundup_rules for update to authenticated
  using (owner_id=(select auth.uid()) and team_id=public.current_team())
  with check (owner_id=(select auth.uid()) and team_id=public.current_team() and exists (
    select 1 from public.work_records w where w.id=goal_id and w.owner_id=(select auth.uid())
      and w.team_id=public.current_team() and w.profile_id is not distinct from savings_roundup_rules.profile_id
      and w.kind='shopping' and w.payload->>'_t'='savings_goal' and w.payload->>'currency'='TRY'
  ));
create policy roundup_read on public.savings_roundups for select to authenticated
  using (owner_id=(select auth.uid()) and team_id=public.current_team());

create function savings_private.record_roundup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare rule public.savings_roundup_rules%rowtype; existing public.savings_roundups%rowtype;
  amount_cents bigint; extra bigint;
begin
  amount_cents := round(new.amount*100)::bigint;
  if tg_op='UPDATE' then
    select * into existing from public.savings_roundups where expense_id=new.id;
    if found then
      extra := (existing.step_minor - (amount_cents % existing.step_minor)) % existing.step_minor;
      update public.savings_roundups set amount_minor=extra where expense_id=new.id;
    end if;
    return new;
  end if;
  if auth.uid() is null or amount_cents is null or amount_cents<=0 then return new; end if;
  select r.* into rule from public.savings_roundup_rules r
    join public.work_records w on w.id=r.goal_id and w.owner_id=r.owner_id and w.team_id=r.team_id
      and w.profile_id is not distinct from r.profile_id
    where r.owner_id=auth.uid() and r.team_id=new.team_id and r.profile_id is not distinct from new.profile_id
      and r.enabled and w.kind='shopping' and w.payload->>'_t'='savings_goal' and w.payload->>'currency'='TRY';
  if not found then return new; end if;
  extra := (rule.step_minor - (amount_cents % rule.step_minor)) % rule.step_minor;
  insert into public.savings_roundups(expense_id,owner_id,team_id,profile_id,goal_id,step_minor,amount_minor)
    values(new.id,rule.owner_id,rule.team_id,rule.profile_id,rule.goal_id,rule.step_minor,extra);
  return new;
end $$;
revoke all on function savings_private.record_roundup() from public,anon,authenticated;
create trigger record_savings_roundup after insert or update of amount on public.expenses
  for each row execute function savings_private.record_roundup();
