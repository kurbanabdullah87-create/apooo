from pathlib import Path
import json, hashlib
src=Path("src/lib/legal-documents.ts").read_text(encoding="utf-8")
version=src.split('LEGAL_VERSION = "')[1].split('"')[0]
if version != "2026-12-29": raise SystemExit("Historical migration: do not regenerate with a newer version.")
docs=json.loads(src.split("LEGAL_DOCUMENTS = ",1)[1].rsplit(" as const;",1)[0])
out="""-- Versioned documents and append-only consent evidence.
create table public.legal_document_versions (
  document_key text not null check (document_key in ('terms','privacy','storage','analytics','gemini')),
  version text not null,
  content_json text not null check (jsonb_typeof(content_json::jsonb) = 'object'),
  sha256_hex text not null check (sha256_hex = encode(sha256(convert_to(content_json, 'UTF8')), 'hex')),
  published_at timestamptz not null default now(),
  primary key (document_key, version)
);
alter table public.legal_document_versions enable row level security;
revoke all on public.legal_document_versions from public, anon, authenticated, service_role;
grant select on public.legal_document_versions to service_role;
"""
for key,doc in docs.items():
 content=json.dumps(doc,ensure_ascii=False,sort_keys=True,separators=(",",":"))
 digest=hashlib.sha256(content.encode()).hexdigest()
 out+=f"insert into public.legal_document_versions(document_key,version,content_json,sha256_hex) values ('{key}','{version}',$legal_doc${content}$legal_doc$,'{digest}');\n"
out+="""
create table public.legal_consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  document_key text not null,
  version text not null,
  action text not null check (action in ('accepted','acknowledged','granted','revoked')),
  recorded_at timestamptz not null default now(),
  foreign key (document_key,version) references public.legal_document_versions(document_key,version),
  check ((document_key='terms' and action='accepted') or
         (document_key='privacy' and action='acknowledged') or
         (document_key in ('analytics','gemini') and action in ('granted','revoked')))
);
create index legal_consent_user_history on public.legal_consent_events(user_id,document_key,id desc);
create unique index legal_consent_mandatory_once on public.legal_consent_events(user_id,document_key,version)
  where document_key in ('terms','privacy');
alter table public.legal_consent_events enable row level security;
revoke all on public.legal_consent_events from public, anon, authenticated, service_role;
grant select on public.legal_consent_events to service_role;

create function public.legal_evidence_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='DELETE' and tg_table_name='legal_consent_events' and pg_trigger_depth()>1 then
    return old; -- account deletion cascades
  end if;
  raise exception 'Legal evidence is append-only' using errcode='42501';
end;
$$;
revoke all on function public.legal_evidence_immutable() from public, anon, authenticated, service_role;
create trigger legal_events_immutable before update or delete on public.legal_consent_events
  for each row execute function public.legal_evidence_immutable();
create trigger legal_documents_immutable before update or delete on public.legal_document_versions
  for each row execute function public.legal_evidence_immutable();

create function public.legal_consent_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); v constant text := 'VERSION';
begin
  if u is null then raise exception 'Oturum gerekli' using errcode='42501'; end if;
  return jsonb_build_object(
    'terms',exists(select 1 from public.legal_consent_events where user_id=u and document_key='terms' and version=v and action='accepted'),
    'privacy',exists(select 1 from public.legal_consent_events where user_id=u and document_key='privacy' and version=v and action='acknowledged'),
    'analytics',coalesce((select action='granted' from public.legal_consent_events where user_id=u and document_key='analytics' and version=v order by id desc limit 1),false),
    'gemini',coalesce((select action='granted' from public.legal_consent_events where user_id=u and document_key='gemini' and version=v order by id desc limit 1),false)
  );
end;
$$;

create function public.record_legal_acceptance(_terms_version text, _privacy_version text, _terms_accepted boolean, _notice_read boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); v constant text := 'VERSION';
begin
  if u is null then raise exception 'Oturum gerekli' using errcode='42501'; end if;
  if _terms_version is distinct from v or _privacy_version is distinct from v or
     _terms_accepted is distinct from true or _notice_read is distinct from true then
    raise exception 'Güncel metinler gerekli' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  insert into public.legal_consent_events(user_id,document_key,version,action)
  values (u,'terms',v,'accepted'),(u,'privacy',v,'acknowledged') on conflict do nothing;
  return public.legal_consent_status();
end;
$$;

create function public.set_legal_preference(_purpose text, _enabled boolean, _version text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); v constant text := 'VERSION'; prior text; desired text;
begin
  if u is null then raise exception 'Oturum gerekli' using errcode='42501'; end if;
  if _purpose is null or _purpose not in ('analytics','gemini') or _enabled is null or _version is distinct from v then
    raise exception 'Geçersiz tercih' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  if _enabled and not ((public.legal_consent_status()->>'terms')::boolean and (public.legal_consent_status()->>'privacy')::boolean) then
    raise exception 'Güncel sözleşme gerekli' using errcode='42501';
  end if;
  desired := case when _enabled then 'granted' else 'revoked' end;
  select action into prior from public.legal_consent_events where user_id=u and document_key=_purpose and version=v order by id desc limit 1;
  if prior is distinct from desired and not (prior is null and not _enabled) then
    if _enabled and (select count(*) from public.legal_consent_events where user_id=u and recorded_at>now()-interval '1 minute') >= 30 then
      raise exception 'Çok fazla istek' using errcode='42900';
    end if;
    insert into public.legal_consent_events(user_id,document_key,version,action) values (u,_purpose,v,desired);
  end if;
  return public.legal_consent_status();
end;
$$;

create function public.legal_consent_history()
returns table(document_key text, version text, action text, recorded_at timestamptz, sha256_hex text)
language sql stable security definer set search_path = '' as $$
  select e.document_key,e.version,e.action,e.recorded_at,d.sha256_hex
  from public.legal_consent_events e join public.legal_document_versions d
  on d.document_key=e.document_key and d.version=e.version
  where e.user_id=auth.uid() order by e.id desc limit 100;
$$;

revoke all on function public.legal_consent_status(), public.record_legal_acceptance(text,text,boolean,boolean),
  public.set_legal_preference(text,boolean,text), public.legal_consent_history() from public, anon;
grant execute on function public.legal_consent_status(), public.record_legal_acceptance(text,text,boolean,boolean),
  public.set_legal_preference(text,boolean,text), public.legal_consent_history() to authenticated;

-- Legacy client-writable preferences and usage events cannot establish consent.
revoke insert,update,delete,truncate,trigger,references on public.ai_consents, public.app_usage_events from public, anon, authenticated;
create or replace function public.record_app_usage(_event_type text, _module text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce((public.legal_consent_status()->>'analytics')::boolean,false) then return; end if;
  perform app_rpc_private.record_app_usage(_event_type,_module);
end;
$$;
revoke all on function public.record_app_usage(text,text) from public, anon;
grant execute on function public.record_app_usage(text,text) to authenticated;
revoke all on function app_rpc_private.record_app_usage(text,text) from public, anon, authenticated;
"""
out=out.replace("VERSION",version)
Path("supabase/migrations/20261229133246_legal_consent_audit.sql").write_text(out,encoding="utf-8")

