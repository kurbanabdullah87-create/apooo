-- Platform yöneticiliği, ekip içi usta/çırak user_roles rollerinden ayrıdır.
begin;
create schema if not exists app_private;
revoke all on schema app_private from public, anon;
grant usage on schema app_private to authenticated, service_role;

create table if not exists public.platform_user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin'))
);
alter table public.platform_user_roles enable row level security;
alter table public.platform_user_roles force row level security;
revoke all on public.platform_user_roles from public, anon, authenticated;
grant select on public.platform_user_roles to authenticated;
grant all on public.platform_user_roles to service_role;
drop policy if exists platform_role_read_own on public.platform_user_roles;
create policy platform_role_read_own on public.platform_user_roles for select to authenticated
  using (user_id = (select auth.uid()));

-- Başlangıçta yalnız belirtilen hesap platform yöneticisidir.
-- Diğer hesapların normal erişimi korunur, platform yöneticiliği kaldırılır.
update public.authorized_emails set is_admin = false, updated_at = now()
where lower(email) <> 'abdullahkurban670@gmail.com' and is_admin;
insert into public.authorized_emails(email, enabled, is_admin)
values ('abdullahkurban670@gmail.com', true, true)
on conflict (email) do update set enabled = true, is_admin = true, updated_at = now();
insert into public.platform_user_roles(user_id, role)
select u.id, case when a.enabled and a.is_admin and u.email_confirmed_at is not null
  then 'admin' else 'user' end
from auth.users u left join public.authorized_emails a on a.email = lower(u.email)
on conflict (user_id) do update set role = excluded.role;

create or replace function app_private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.platform_user_roles r join auth.users u on u.id = r.user_id
    where r.user_id = (select auth.uid()) and r.role = 'admin'
      and u.email_confirmed_at is not null
  );
$$;
revoke all on function app_private.is_admin() from public, anon;
grant execute on function app_private.is_admin() to authenticated, service_role;

create or replace function public.is_admin()
returns boolean language sql stable security invoker set search_path = ''
as $$ select app_private.is_admin(); $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;
drop policy if exists platform_roles_admin_read on public.platform_user_roles;
create policy platform_roles_admin_read on public.platform_user_roles for select to authenticated
  using ((select public.is_admin()));

-- Mevcut RPC ve policy'lerin tamamı aynı denetimi kullanır.
create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select app_private.is_admin(); $$;
revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated, service_role;

create or replace function public.admin_list_authorized_emails()
returns table(email text, enabled boolean, is_admin boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$ begin
  if not public.is_app_admin() then
    raise exception 'Yetkisiz' using errcode = '42501';
  end if;
  return query select a.email, a.enabled, a.is_admin, a.created_at
    from public.authorized_emails a order by a.is_admin desc, a.enabled desc, a.email;
end; $$;
revoke all on function public.admin_list_authorized_emails() from public, anon;
grant execute on function public.admin_list_authorized_emails() to authenticated, service_role;

create or replace function app_private.sync_platform_role(_uid uuid)
returns void language sql security definer set search_path = ''
as $$
  insert into public.platform_user_roles(user_id, role)
  select u.id, case when u.email_confirmed_at is not null and exists (
    select 1 from public.authorized_emails a
    where a.email = lower(u.email) and a.enabled and a.is_admin
  ) then 'admin' else 'user' end
  from auth.users u where u.id = _uid
  on conflict (user_id) do update set role = excluded.role;
$$;
create or replace function app_private.on_auth_role_change()
returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  perform app_private.sync_platform_role(new.id);
  return new;
end; $$;
drop trigger if exists sync_platform_role_on_auth on auth.users;
create trigger sync_platform_role_on_auth after insert or update of email, email_confirmed_at
  on auth.users for each row execute function app_private.on_auth_role_change();

create or replace function app_private.on_authorized_role_change()
returns trigger language plpgsql security definer set search_path = ''
as $$ declare uid uuid; begin
  if tg_op <> 'INSERT' then
    for uid in select u.id from auth.users u where lower(u.email) = old.email loop
      perform app_private.sync_platform_role(uid);
    end loop;
  end if;
  if tg_op <> 'DELETE' then
    for uid in select u.id from auth.users u where lower(u.email) = new.email loop
      perform app_private.sync_platform_role(uid);
    end loop;
  end if;
  return null;
end; $$;
drop trigger if exists sync_platform_role_on_authorization on public.authorized_emails;
create trigger sync_platform_role_on_authorization after insert or update or delete
  on public.authorized_emails for each row execute function app_private.on_authorized_role_change();
revoke all on function app_private.sync_platform_role(uuid),
  app_private.on_auth_role_change(), app_private.on_authorized_role_change()
  from public, anon, authenticated;

-- RLS dışındaki TRUNCATE/REFERENCES/TRIGGER yetkilerini kaldır.
-- Mevcut policy'lerin izin verdiği authenticated DML işlemlerini koru.
do $$ declare t record; p record; begin
  for t in select c.oid, c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind in ('r','p') and c.relrowsecurity
  loop
    execute format('revoke all on table public.%I from public, anon, authenticated', t.relname);
    for p in select distinct cmd from pg_policies where schemaname='public' and tablename=t.relname
      and (roles && array['public','authenticated']::name[])
    loop
      if p.cmd = 'ALL' then
        execute format('grant select, insert, update, delete on table public.%I to authenticated', t.relname);
      elsif p.cmd in ('SELECT','INSERT','UPDATE','DELETE') then
        execute format('grant %s on table public.%I to authenticated', p.cmd, t.relname);
      end if;
    end loop;
  end loop;
  -- Herkese açık uygulama markası.
  grant select on public.app_branding to anon;
  grant select on public.platform_user_roles to authenticated;
end $$;

-- Trigger işlevleri RPC olarak çağrılamaz. Eski fiyat kataloğu anonim erişime kapalıdır.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as signature from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in
      ('audit_business_profile_change','enforce_customer_credit_guard','guard_job_equipment','get_plan_catalog')
  loop
    execute format('revoke execute on function %s from public, anon', f.signature);
    if f.signature::text !~ 'get_plan_catalog' then
      execute format('revoke execute on function %s from authenticated', f.signature);
    else
      execute format('grant execute on function %s to authenticated, service_role', f.signature);
    end if;
  end loop;
end $$;
commit;
