begin;
create or replace function public.has_full_access()
returns boolean language sql stable security definer set search_path = ''
as $$ select auth.uid() is not null $$;
create or replace function public.has_module_access(_feature text)
returns boolean language sql stable security definer set search_path = ''
as $$ select auth.uid() is not null and coalesce((public.get_current_module_access()->>_feature)::boolean, false) $$;
create or replace function public.is_team_usta()
returns boolean language sql stable security definer set search_path = ''
as $$ select auth.uid() is not null and public.current_team() = auth.uid() $$;
revoke all on function public.has_full_access(), public.has_module_access(text), public.is_team_usta() from public, anon;
grant execute on function public.has_full_access(), public.has_module_access(text), public.is_team_usta() to authenticated, service_role;
commit;
