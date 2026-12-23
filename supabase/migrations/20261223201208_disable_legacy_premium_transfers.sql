-- Preserve historical records while closing all manual Premium payment RPCs.
DO $$
DECLARE fn record; tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['payment_settings', 'bank_transfer_requests'] LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', tbl);
    END IF;
  END LOOP;
  FOR fn IN SELECT p.oid::regprocedure AS signature
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY(ARRAY[
      'get_payment_instructions','set_payment_instructions','start_bank_transfer',
      'submit_bank_transfer','list_my_bank_transfers','admin_list_bank_transfers','admin_review_bank_transfer'
    ])
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, service_role', fn.signature);
  END LOOP;
END $$;
