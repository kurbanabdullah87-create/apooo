create table if not exists public.budget_envelopes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  profile_id uuid not null references public.business_profiles(id) on delete cascade,
  category text not null check (length(btrim(category)) between 1 and 80),
  monthly_limit numeric(12, 2) not null check (monthly_limit >= 0),
  carry_over boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, profile_id, category)
);

alter table public.budget_envelopes enable row level security;
alter table public.budget_envelopes force row level security;

revoke all on public.budget_envelopes from public, anon, authenticated;
grant select, delete, insert(profile_id, category, monthly_limit, carry_over),
  update(category, monthly_limit, carry_over) on public.budget_envelopes to authenticated;

drop policy if exists budget_envelopes_select on public.budget_envelopes;
create policy budget_envelopes_select on public.budget_envelopes for select to authenticated
  using (owner_id = (select auth.uid()) and exists (
    select 1 from public.business_profiles p
    where p.id = budget_envelopes.profile_id and p.team_id = (select auth.uid())
  ));

drop policy if exists budget_envelopes_insert on public.budget_envelopes;
create policy budget_envelopes_insert on public.budget_envelopes for insert to authenticated
  with check (owner_id = (select auth.uid()) and exists (
    select 1 from public.business_profiles p
    where p.id = budget_envelopes.profile_id and p.team_id = (select auth.uid()) and not p.is_archived
  ));

drop policy if exists budget_envelopes_update on public.budget_envelopes;
create policy budget_envelopes_update on public.budget_envelopes for update to authenticated
  using (owner_id = (select auth.uid()) and exists (
    select 1 from public.business_profiles p
    where p.id = budget_envelopes.profile_id and p.team_id = (select auth.uid()) and not p.is_archived
  ))
  with check (owner_id = (select auth.uid()) and exists (
    select 1 from public.business_profiles p
    where p.id = budget_envelopes.profile_id and p.team_id = (select auth.uid()) and not p.is_archived
  ));

drop policy if exists budget_envelopes_delete on public.budget_envelopes;
create policy budget_envelopes_delete on public.budget_envelopes for delete to authenticated
  using (owner_id = (select auth.uid()) and exists (
    select 1 from public.business_profiles p
    where p.id = budget_envelopes.profile_id and p.team_id = (select auth.uid()) and not p.is_archived
  ));

drop trigger if exists budget_envelopes_updated_at on public.budget_envelopes;
create trigger budget_envelopes_updated_at before update on public.budget_envelopes
  for each row execute function public.touch_business_profile_updated_at();

notify pgrst, 'reload schema';
