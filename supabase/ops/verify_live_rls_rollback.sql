do $test$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); admin_id uuid; rec uuid; n integer; denied boolean;
begin
  begin
    insert into auth.users(id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values
      (a, 'authenticated', 'authenticated', 'rls-check-' || a || '@example.invalid', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
      (b, 'authenticated', 'authenticated', 'rls-check-' || b || '@example.invalid', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now());
    select id into strict admin_id from auth.users where lower(email)='abdullahkurban670@gmail.com';
    perform set_config('request.jwt.claim.sub', b::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    insert into public.work_records(owner_id, kind, payload) values (b, 'job', '{"security_test":true}') returning id into rec;
    perform set_config('request.jwt.claim.sub', a::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    if public.is_admin() then raise exception 'normal_admin'; end if;
    select count(*) into n from public.work_records where id=rec;
    if n <> 0 then raise exception 'cross_read'; end if;
    update public.work_records set payload='{}' where id=rec;
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'cross_update'; end if;
    delete from public.work_records where id=rec;
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'cross_delete'; end if;
    denied := false;
    begin
      update public.platform_user_roles set role='admin' where user_id=a;
      get diagnostics n = row_count;
      if n > 0 then raise exception 'role_escalation'; end if;
      denied := true;
    exception when insufficient_privilege then denied := true;
    end;
    if not denied then raise exception 'role_check_failed'; end if;
    select count(*) into n from public.authorized_emails;
    if n <> 0 then raise exception 'admin_table_read'; end if;
    denied := false;
    begin
      perform public.admin_list_authorized_emails();
    exception when insufficient_privilege then denied := true;
    end;
    if not denied then raise exception 'admin_rpc_allowed'; end if;
    perform set_config('request.jwt.claim.sub', admin_id::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
    if not public.is_admin() then raise exception 'admin_missing'; end if;
    select count(*) into n from public.admin_list_authorized_emails();
    if n < 1 then raise exception 'admin_rpc_empty'; end if;
    perform set_config('role', 'none', true);
    raise exception using errcode='ZX001', message='rollback_security_test';
  exception when sqlstate 'ZX001' then null;
  end;
end $test$;
