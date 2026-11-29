DO $$
DECLARE
  target record;
  protected_columns text;
  check_table text;
BEGIN
  FOR target IN
    SELECT c.oid, c.relname, c.relrowsecurity, c.relforcerowsecurity,
      EXISTS (
        SELECT 1 FROM pg_attribute a
        WHERE a.attrelid=c.oid AND a.attname='user_id' AND a.attnum > 0 AND NOT a.attisdropped
      ) AS has_user_id,
      EXISTS (
        SELECT 1 FROM pg_attribute a
        WHERE a.attrelid=c.oid AND a.attname='id' AND a.attnum > 0 AND NOT a.attisdropped
      ) AS has_id
    FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','p')
      AND (
        c.relname IN ('profiles','authorized_emails','audit_events','audit_logs')
        OR EXISTS (
          SELECT 1 FROM pg_attribute a
          WHERE a.attrelid=c.oid AND a.attname='user_id' AND a.attnum > 0 AND NOT a.attisdropped
        )
      )
  LOOP
    IF NOT target.relrowsecurity THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', target.relname);
    END IF;
    IF NOT target.relforcerowsecurity THEN
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', target.relname);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polrelid=target.oid) THEN
      IF target.has_user_id THEN
        EXECUTE format(
          'CREATE POLICY saha_owner_access ON public.%I FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)',
          target.relname
        );
      ELSIF target.relname='profiles' AND target.has_id THEN
        EXECUTE 'CREATE POLICY saha_profile_owner_access ON public.profiles FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id)';
      END IF;
    END IF;
  END LOOP;

  IF to_regclass('public.profiles') IS NOT NULL THEN
    SELECT string_agg(format('%I', column_name), ', ' ORDER BY column_name)
      INTO protected_columns
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name='profiles'
      AND column_name IN ('is_pro','plan_tier','role','subscription_end');
    IF protected_columns IS NOT NULL THEN
      EXECUTE format('REVOKE UPDATE (%s) ON public.profiles FROM authenticated, anon', protected_columns);
    END IF;
  END IF;
  IF to_regclass('public.user_roles') IS NOT NULL THEN
    EXECUTE 'REVOKE UPDATE ON public.user_roles FROM authenticated, anon';
  END IF;

  FOREACH check_table IN ARRAY ARRAY[
    'transactions','expenses','debt_records','debt_installments','debt_payments',
    'credit_card_records','credit_card_installments','payment_orders'
  ] LOOP
    IF to_regclass(format('public.%I', check_table)) IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema='public' AND table_name=check_table AND column_name='amount'
      )
      AND NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid=to_regclass(format('public.%I', check_table))
          AND conname=check_table || '_saha_amount_positive'
      ) THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (amount > 0) NOT VALID',
        check_table, check_table || '_saha_amount_positive'
      );
    END IF;
  END LOOP;

  IF to_regclass('public.audit_events') IS NOT NULL THEN
    EXECUTE 'REVOKE UPDATE, DELETE ON public.audit_events FROM authenticated, anon';
  END IF;
  IF to_regclass('public.audit_logs') IS NOT NULL THEN
    EXECUTE 'REVOKE UPDATE, DELETE ON public.audit_logs FROM authenticated, anon';
  END IF;
END;
$$;
