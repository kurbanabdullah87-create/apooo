create or replace function public.audit_business_profile_change()
returns trigger language plpgsql security definer set search_path = 'public'
as $$
declare audit_action text;
begin
  -- Cascading account deletion may already have removed the parent workspace.
  if not exists (select 1 from public.profiles where id = new.team_id) then return new; end if;
  if tg_op = 'INSERT' then audit_action := 'created';
  elsif old.is_archived is distinct from new.is_archived then
    audit_action := case when new.is_archived then 'archived' else 'restored' end;
  else audit_action := 'updated'; end if;
  insert into public.business_profile_audit(team_id, profile_id, actor_id, action)
  values (new.team_id, new.id, coalesce(auth.uid(), new.created_by), audit_action);
  return new;
end;
$$;
