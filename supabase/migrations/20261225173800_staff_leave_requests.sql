create table public.staff_leave_requests (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null,
 applicant_id uuid not null references auth.users(id) on delete cascade,
 applicant_name text not null check(char_length(applicant_name)<=160),
 request_type text not null check(request_type in ('leave','medical')),
 start_on date not null,
 end_on date not null check(end_on>=start_on),
 note text check(char_length(note)<=1000),
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 reviewer_id uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 created_at timestamptz not null default now()
);
create index on public.staff_leave_requests(team_id,created_at desc);
alter table public.staff_leave_requests enable row level security;
revoke all on public.staff_leave_requests from public,anon,authenticated;
grant select on public.staff_leave_requests to authenticated;
create policy leave_read on public.staff_leave_requests for select to authenticated
 using(team_id=public.current_team() and (applicant_id=(select auth.uid()) or public.is_team_usta()));
create function public.submit_staff_leave(typ text, first_day date, last_day date, message text) returns uuid
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); team uuid:=public.current_team(); display text; result uuid;
begin
 if uid is null or team is null then raise exception 'Access denied' using errcode='42501'; end if;
 if typ is null or typ not in ('leave','medical') or first_day is null or last_day is null or last_day<first_day
  or last_day-first_day>366 or char_length(coalesce(message,''))>1000 then raise exception 'Invalid request'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if exists(select 1 from public.staff_leave_requests where applicant_id=uid and team_id=team
  and status in ('pending','approved') and start_on<=last_day and end_on>=first_day) then raise exception 'Overlapping request'; end if;
 if (select count(*) from public.staff_leave_requests where applicant_id=uid and status='pending')>=20 then raise exception 'Too many pending requests'; end if;
 select left(coalesce(nullif(username,''),uid::text),160) into display from public.profiles where id=uid;
 insert into public.staff_leave_requests(team_id,applicant_id,applicant_name,request_type,start_on,end_on,note)
  values(team,uid,coalesce(display,uid::text),typ,first_day,last_day,nullif(btrim(message),'')) returning id into result;
 return result;
end $$;
create function public.review_staff_leave(request_id uuid, decision text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_team_usta() or decision not in ('approved','rejected') then
  raise exception 'Access denied' using errcode='42501'; end if;
 update public.staff_leave_requests set status=decision,reviewer_id=auth.uid(),reviewed_at=now()
  where id=request_id and team_id=public.current_team() and status='pending' and applicant_id<>auth.uid();
 return found;
end $$;
create function public.cancel_staff_leave(request_id uuid) returns boolean
language sql volatile security definer set search_path='' as $$
 with changed as (update public.staff_leave_requests set status='cancelled'
  where id=request_id and applicant_id=auth.uid() and team_id=public.current_team() and status='pending' returning 1)
 select exists(select 1 from changed)
$$;
revoke all on function public.submit_staff_leave(text,date,date,text),public.review_staff_leave(uuid,text),public.cancel_staff_leave(uuid) from public,anon,authenticated;
grant execute on function public.submit_staff_leave(text,date,date,text),public.review_staff_leave(uuid,text),public.cancel_staff_leave(uuid) to authenticated;
