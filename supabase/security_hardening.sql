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
      ) AS has_id,
      EXISTS (
        SELECT 1 FROM pg_attribute a
        WHERE a.attrelid=c.oid AND a.attname='owner_id' AND a.attnum > 0 AND NOT a.attisdropped
      ) AS has_owner_id
    FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','p')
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
      ELSIF target.has_owner_id THEN
        EXECUTE format('CREATE POLICY saha_owner_access ON public.%I FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id)', target.relname);
      ELSE
        EXECUTE format('CREATE POLICY saha_deny_unowned_access ON public.%I FOR ALL USING (false) WITH CHECK (false)', target.relname);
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

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  bucket_key text PRIMARY KEY CHECK (bucket_key ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  attempt_count integer NOT NULL CHECK (attempt_count > 0)
);
ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_rate_limits FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_rate_limits FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.consume_api_rate_limit(_bucket_key text, _max_attempts integer, _window_seconds integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE allowed boolean;
BEGIN
  IF _bucket_key !~ '^[0-9a-f]{64}$' OR _max_attempts < 1 OR _max_attempts > 1000 OR _window_seconds < 1 OR _window_seconds > 86400 THEN
    RAISE EXCEPTION 'invalid_rate_limit_parameters';
  END IF;
  INSERT INTO public.api_rate_limits(bucket_key, window_started_at, attempt_count)
    VALUES (_bucket_key, now(), 1)
  ON CONFLICT (bucket_key) DO UPDATE SET
    attempt_count = CASE WHEN public.api_rate_limits.window_started_at <= now() - make_interval(secs => _window_seconds) THEN 1 ELSE public.api_rate_limits.attempt_count + 1 END,
    window_started_at = CASE WHEN public.api_rate_limits.window_started_at <= now() - make_interval(secs => _window_seconds) THEN now() ELSE public.api_rate_limits.window_started_at END
  RETURNING attempt_count <= _max_attempts INTO allowed;
  RETURN allowed;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_api_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
DO $$ BEGIN
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.consume_api_rate_limit(text, integer, integer) TO service_' || 'role';
END $$;
