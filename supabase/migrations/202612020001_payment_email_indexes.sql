ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS email text;

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  bucket_key text PRIMARY KEY CHECK (bucket_key ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  attempt_count integer NOT NULL CHECK (attempt_count > 0)
);
ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_rate_limits FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_rate_limits FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.consume_api_rate_limit(_bucket_key text, _max_attempts integer, _window_seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE allowed boolean;
BEGIN
  IF _bucket_key !~ '^[0-9a-f]{64}$' OR _max_attempts < 1 OR _max_attempts > 1000 OR _window_seconds < 1 OR _window_seconds > 86400 THEN
    RAISE EXCEPTION 'invalid_rate_limit_parameters';
  END IF;
  INSERT INTO public.api_rate_limits(bucket_key, window_started_at, attempt_count) VALUES (_bucket_key, now(), 1)
  ON CONFLICT (bucket_key) DO UPDATE SET
    attempt_count = CASE WHEN public.api_rate_limits.window_started_at <= now() - make_interval(secs => _window_seconds) THEN 1 ELSE public.api_rate_limits.attempt_count + 1 END,
    window_started_at = CASE WHEN public.api_rate_limits.window_started_at <= now() - make_interval(secs => _window_seconds) THEN now() ELSE public.api_rate_limits.window_started_at END
  RETURNING attempt_count <= _max_attempts INTO allowed;
  RETURN allowed;
END $$;
REVOKE ALL ON FUNCTION public.consume_api_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
DO $$ BEGIN
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.consume_api_rate_limit(text, integer, integer) TO service_' || 'role';
END $$;

DO $$
DECLARE
  t record;
  index_name text;
  date_column text;
BEGIN
  FOR t IN
    SELECT DISTINCT c.table_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.column_name = 'user_id'
  LOOP
    FOREACH date_column IN ARRAY ARRAY['created_at', 'occurred_on', 'date'] LOOP
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = t.table_name AND column_name = date_column
      ) THEN
        index_name := left('idx_' || t.table_name || '_user_' || date_column, 60);
        EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (user_id, %I DESC)', index_name, t.table_name, date_column);
      END IF;
    END LOOP;
  END LOOP;

  IF to_regclass('public.transactions') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_transactions_customer_occurred
      ON public.transactions (customer_id, occurred_on DESC, created_at DESC);
  END IF;
END
$$;
