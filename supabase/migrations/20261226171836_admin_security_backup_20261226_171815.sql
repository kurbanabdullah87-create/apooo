begin;
create table public.admin_roles_backup_20261226_171815 as
 select 'authorized_emails'::text as source, to_jsonb(r) as record from public.authorized_emails r
 union all select 'user_roles', to_jsonb(r) from public.user_roles r;
alter table public.admin_roles_backup_20261226_171815 enable row level security;
alter table public.admin_roles_backup_20261226_171815 force row level security;
revoke all on public.admin_roles_backup_20261226_171815 from public, anon, authenticated;
grant select on public.admin_roles_backup_20261226_171815 to service_role;
create table public.admin_schema_backup_20261226_171815 (created_at timestamptz not null default now(), snapshot jsonb not null);
insert into public.admin_schema_backup_20261226_171815(snapshot)
select jsonb_build_object(
 'tables',(select jsonb_agg(to_jsonb(t)) from (select n.nspname,c.relname,c.relrowsecurity,c.relforcerowsecurity,c.relacl::text from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p') and c.relname not like 'admin_%_backup_20261226_171815') t),
 'columns',(select jsonb_agg(to_jsonb(t)) from (select table_name,column_name,ordinal_position,data_type,is_nullable,column_default from information_schema.columns where table_schema='public') t),
 'constraints',(select jsonb_agg(to_jsonb(t)) from (select c.conname,c.conrelid::regclass::text as relation,pg_get_constraintdef(c.oid) as definition from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public') t),
 'indexes',(select jsonb_agg(to_jsonb(t)) from pg_indexes t where schemaname='public'),
 'policies',(select jsonb_agg(to_jsonb(t)) from pg_policies t where schemaname in ('public','storage')),
 'functions',(select jsonb_agg(to_jsonb(t)) from (select n.nspname,p.oid::regprocedure::text as signature,pg_get_functiondef(p.oid) as definition,p.proacl::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','app_private') and p.prokind in ('f','p')) t),
 'triggers',(select jsonb_agg(to_jsonb(t)) from (select n.nspname,c.relname,pg_get_triggerdef(g.oid) as definition from pg_trigger g join pg_class c on c.oid=g.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','auth','storage') and not g.tgisinternal) t)
);
alter table public.admin_schema_backup_20261226_171815 enable row level security;
alter table public.admin_schema_backup_20261226_171815 force row level security;
revoke all on public.admin_schema_backup_20261226_171815 from public, anon, authenticated;
grant select on public.admin_schema_backup_20261226_171815 to service_role;
commit;
