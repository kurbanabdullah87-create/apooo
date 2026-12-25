-- Preserve shared audit history while allowing the account identity to be removed.
alter table public.admin_plan_grant_events alter column actor_id drop not null;
alter table public.admin_plan_grant_events drop constraint admin_plan_grant_events_actor_id_fkey;
alter table public.admin_plan_grant_events add constraint admin_plan_grant_events_actor_id_fkey foreign key (actor_id) references auth.users(id) on delete set null;
alter table public.admin_plan_grants alter column granted_by drop not null;
alter table public.admin_plan_grants drop constraint admin_plan_grants_granted_by_fkey;
alter table public.admin_plan_grants add constraint admin_plan_grants_granted_by_fkey foreign key (granted_by) references auth.users(id) on delete set null;
alter table public.business_profile_audit alter column actor_id drop not null;
alter table public.business_profile_audit drop constraint business_profile_audit_actor_id_fkey;
alter table public.business_profile_audit add constraint business_profile_audit_actor_id_fkey foreign key (actor_id) references auth.users(id) on delete set null;
alter table public.business_profiles alter column created_by drop not null;
alter table public.business_profiles drop constraint business_profiles_created_by_fkey;
alter table public.business_profiles add constraint business_profiles_created_by_fkey foreign key (created_by) references auth.users(id) on delete set null;
