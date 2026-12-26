begin;
alter table public.ai_reports add column if not exists reviewed_at timestamptz;
alter table public.ai_reports add column if not exists reviewed_by uuid references auth.users(id) on delete set null;

create or replace function app_private.admin_list_ai_reports()
returns table(id uuid, scope text, reason text, note text, answer_excerpt text, created_at timestamptz, reviewed_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$ begin
  if not public.is_app_admin() then raise exception 'Yetkisiz' using errcode = '42501'; end if;
  return query select r.id, r.scope, r.reason, r.note, r.answer_excerpt, r.created_at, r.reviewed_at
    from public.ai_reports r order by r.reviewed_at nulls first, r.created_at desc limit 100;
end; $$;
create or replace function app_private.admin_review_ai_report(_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$ begin
  if not public.is_app_admin() then raise exception 'Yetkisiz' using errcode = '42501'; end if;
  update public.ai_reports set reviewed_at = now(), reviewed_by = auth.uid() where id = _id;
  if not found then raise exception 'Bildirim bulunamadı' using errcode = 'P0002'; end if;
end; $$;
create or replace function public.admin_list_ai_reports()
returns table(id uuid, scope text, reason text, note text, answer_excerpt text, created_at timestamptz, reviewed_at timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from app_private.admin_list_ai_reports(); $$;
create or replace function public.admin_review_ai_report(_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select app_private.admin_review_ai_report(_id); $$;
revoke all on function app_private.admin_list_ai_reports(), app_private.admin_review_ai_report(uuid) from public, anon;
grant execute on function app_private.admin_list_ai_reports(), app_private.admin_review_ai_report(uuid) to authenticated, service_role;
revoke all on function public.admin_list_ai_reports(), public.admin_review_ai_report(uuid) from public, anon;
grant execute on function public.admin_list_ai_reports(), public.admin_review_ai_report(uuid) to authenticated, service_role;
commit;
