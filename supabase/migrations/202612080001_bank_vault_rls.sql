DO $$
DECLARE
  target text;
  policy_row record;
  policy_name text;
BEGIN
  FOREACH target IN ARRAY ARRAY['bank_accounts', 'bank_transactions', 'bank_documents'] LOOP
    IF to_regclass(format('public.%I', target)) IS NULL THEN
      CONTINUE;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = target AND column_name = 'owner_id'
    ) THEN
      RAISE EXCEPTION 'public.% is missing owner_id; refusing unsafe policy setup', target;
    END IF;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', target);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', target);
    FOR policy_row IN
      SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = target
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_row.policyname, target);
    END LOOP;

    policy_name := target || '_owner_only';
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id)',
      policy_name, target
    );
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', target);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', target);
  END LOOP;

  IF to_regclass('public.bank_transactions') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='bank_transactions' AND column_name='amount') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.bank_transactions') AND conname='bank_transactions_amount_positive') THEN
      ALTER TABLE public.bank_transactions ADD CONSTRAINT bank_transactions_amount_positive CHECK (amount > 0) NOT VALID;
    END IF;
  END IF;
END $$;
