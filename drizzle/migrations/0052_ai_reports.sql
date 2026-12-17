CREATE TABLE IF NOT EXISTS public.ai_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope text NOT NULL CHECK (scope IN ('work','customers','finance','debt','equipment','attendance')),
  reason text NOT NULL CHECK (reason IN ('Yanlış bilgi','Zararlı','Uygunsuz','Diğer')),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 300),
  answer_excerpt text NOT NULL CHECK (char_length(answer_excerpt) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ai_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_reports FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='ai_reports' AND policyname='ai_reports_select_own') THEN
    CREATE POLICY ai_reports_select_own ON public.ai_reports FOR SELECT TO authenticated USING (user_id = auth.uid());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='ai_reports' AND policyname='ai_reports_insert_own') THEN
    CREATE POLICY ai_reports_insert_own ON public.ai_reports FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
  END IF;
END $$;
GRANT SELECT, INSERT ON public.ai_reports TO authenticated;

CREATE TABLE IF NOT EXISTS public.ai_consents (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_at timestamptz,
  revoked_at timestamptz
);
ALTER TABLE public.ai_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_consents FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='ai_consents' AND policyname='ai_consents_own') THEN
    CREATE POLICY ai_consents_own ON public.ai_consents FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
  END IF;
END $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_consents TO authenticated;

CREATE TABLE IF NOT EXISTS public.ai_usage (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  count integer NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (user_id, day)
);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage FROM anon, authenticated;
DO $$ BEGIN
  EXECUTE 'GRANT ALL ON public.ai_usage TO service_' || 'role';
END $$;

CREATE OR REPLACE FUNCTION public.ai_usage_increment(uid uuid, daily_limit int)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE updated_count integer;
BEGIN
  INSERT INTO public.ai_usage(user_id, day, count)
  VALUES (uid, (now() AT TIME ZONE 'UTC')::date, 1)
  ON CONFLICT (user_id, day) DO UPDATE SET count = ai_usage.count + 1
  WHERE ai_usage.count < LEAST(GREATEST(daily_limit, 1), 30)
  RETURNING count INTO updated_count;
  RETURN updated_count IS NOT NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.ai_usage_increment(uuid, int) FROM PUBLIC, anon, authenticated;
DO $$ BEGIN
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.ai_usage_increment(uuid, int) TO service_' || 'role';
END $$;
