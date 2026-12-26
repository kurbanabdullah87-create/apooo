begin;
alter table public.authorized_emails add constraint authorized_single_platform_admin
  check (not coalesce(is_admin,false) or lower(email)='abdullahkurban670@gmail.com');
do $$ declare f record; begin
  for f in select p.oid::regprocedure as signature from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in
      ('admin_set_email_admin','admin_set_user_premium','admin_list_user_plan_access',
       'admin_list_plan_grant_events','get_plan_catalog','list_plan_campaigns',
       'save_plan_campaign','delete_plan_campaign','set_plan_price')
  loop
    execute format('revoke all on function %s from public, anon, authenticated',f.signature);
    execute format('grant execute on function %s to service_role',f.signature);
  end loop;
end $$;
commit;
