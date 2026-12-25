create or replace function public.prepare_account_deletion(_user_id uuid, _dry_run boolean)
returns text language plpgsql security definer set search_path = ''
as $$
declare workspace uuid; t text;
begin
  if coalesce(auth.role(), '') <> 'service_role' and session_user not in ('postgres','supabase_admin') then
    raise exception 'Yetkisiz' using errcode = '42501';
  end if;
  select team_id into workspace from public.profiles where id = _user_id;
  if workspace is null then return 'account_not_found'; end if;
  if workspace = _user_id and exists (
    select 1 from public.profiles where team_id = workspace and id <> _user_id
  ) then return 'shared_workspace'; end if;
  if _dry_run then return 'ready'; end if;

  -- Only an unshared workspace is removed. Shared workspace records stay intact.
  if workspace = _user_id then
    foreach t in array array[
      'transactions','expenses','work_records','customers','message_templates',
      'bank_transactions','bank_documents','bank_connections','bank_accounts',
      'debt_payment_promises','debt_payments','debt_installments','debt_records',
      'credit_card_records','push_subscriptions','business_profile_audit','business_profiles'
    ] loop
      execute format('delete from public.%I where team_id = $1', t) using workspace;
    end loop;
  end if;
  return 'ready';
end;
$$;
revoke all on function public.prepare_account_deletion(uuid, boolean) from public, anon, authenticated;
grant execute on function public.prepare_account_deletion(uuid, boolean) to service_role;
