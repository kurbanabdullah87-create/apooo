BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_pro boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS plan_tier text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS subscription_end timestamptz;
REVOKE UPDATE ON TABLE public.profiles FROM authenticated, anon;
GRANT UPDATE (display_name) ON TABLE public.profiles TO authenticated;
REVOKE UPDATE (is_pro, plan_tier, subscription_end) ON public.profiles FROM authenticated, anon;

ALTER TABLE public.plan_entitlements
  DROP CONSTRAINT IF EXISTS plan_entitlements_plan_code_check;
ALTER TABLE public.plan_entitlements
  ADD CONSTRAINT plan_entitlements_plan_code_check CHECK (plan_code IN ('premium_monthly','premium_annual'));

CREATE TABLE IF NOT EXISTS public.play_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id text NOT NULL CHECK (product_id IN ('saha_pro_aylik','saha_pro_yillik')),
  purchase_token text NOT NULL UNIQUE,
  order_id text UNIQUE,
  status text NOT NULL CHECK (status IN ('active','expired','pending','on_hold','paused','canceled','revoked')),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS play_purchases_user_created_idx ON public.play_purchases(user_id, created_at DESC);
ALTER TABLE public.play_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.play_purchases FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.play_purchases FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.play_purchases TO authenticated;
GRANT ALL ON public.play_purchases TO service_role;
DROP POLICY IF EXISTS "users read own Google Play purchases" ON public.play_purchases;
CREATE POLICY "users read own Google Play purchases" ON public.play_purchases FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.record_google_play_purchase(
  _user_id uuid, _product_id text, _purchase_token text, _order_id text,
  _status text, _expires_at timestamptz
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE purchase_row_id uuid; mapped_plan text; has_access boolean;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN RAISE EXCEPTION 'Service role required.' USING ERRCODE='42501'; END IF;
  IF _product_id NOT IN ('saha_pro_aylik','saha_pro_yillik') THEN RAISE EXCEPTION 'Unknown Play product.' USING ERRCODE='22023'; END IF;
  IF _status NOT IN ('active','expired','pending','on_hold','paused','canceled','revoked') THEN RAISE EXCEPTION 'Unknown purchase status.' USING ERRCODE='22023'; END IF;
  mapped_plan := CASE _product_id WHEN 'saha_pro_aylik' THEN 'premium_monthly' ELSE 'premium_annual' END;

  INSERT INTO public.play_purchases(user_id, product_id, purchase_token, order_id, status, expires_at)
  VALUES (_user_id, _product_id, _purchase_token, nullif(_order_id, ''), _status, _expires_at)
  ON CONFLICT (purchase_token) DO UPDATE SET
    product_id=excluded.product_id, order_id=excluded.order_id, status=excluded.status,
    expires_at=excluded.expires_at
  WHERE public.play_purchases.user_id = excluded.user_id
  RETURNING id INTO purchase_row_id;
  IF purchase_row_id IS NULL THEN
    RAISE EXCEPTION 'purchase_token_reused' USING ERRCODE='23505';
  END IF;

  IF _status IN ('active','canceled') AND _expires_at > now() THEN
    INSERT INTO public.plan_entitlements(user_id, plan_code, status, starts_at, expires_at, provider, provider_reference, updated_at)
    VALUES (_user_id, mapped_plan, 'active', now(), _expires_at, 'google_play', purchase_row_id::text, now())
    ON CONFLICT (user_id) DO UPDATE SET
      plan_code=excluded.plan_code, status='active', starts_at=now(),
      expires_at=greatest(public.plan_entitlements.expires_at, excluded.expires_at),
      provider='google_play', provider_reference=purchase_row_id::text, updated_at=now();
  ELSIF _status IN ('expired','canceled','revoked') THEN
    UPDATE public.plan_entitlements SET status=_status, updated_at=now()
    WHERE user_id=_user_id AND provider='google_play' AND provider_reference=purchase_row_id::text;
  END IF;

  SELECT EXISTS (
      SELECT 1 FROM auth.users u JOIN public.authorized_emails a ON a.email=lower(u.email)
      WHERE u.id=_user_id AND u.email_confirmed_at IS NOT NULL AND a.enabled
    ) OR EXISTS (
      SELECT 1 FROM public.plan_entitlements e
      WHERE e.user_id=_user_id AND e.status='active' AND e.starts_at<=now() AND e.expires_at>now()
    ) OR EXISTS (
      SELECT 1 FROM public.admin_plan_grants g
      WHERE g.user_id=_user_id AND g.status='active' AND g.starts_at<=now() AND (g.expires_at IS NULL OR g.expires_at>now())
    ) INTO has_access;

  UPDATE public.profiles SET
    is_pro=has_access,
    plan_tier=CASE WHEN has_access THEN 'pro' ELSE 'free' END,
    subscription_end=(SELECT max(e.expires_at) FROM public.plan_entitlements e
      WHERE e.user_id=_user_id AND e.provider='google_play' AND e.status='active' AND e.starts_at<=now() AND e.expires_at>now())
  WHERE id=_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.record_google_play_purchase(uuid,text,text,text,text,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_google_play_purchase(uuid,text,text,text,text,timestamptz) TO service_role;

-- Remove retired transfer checkout RPCs while retaining prior payment history and settings.
DROP FUNCTION IF EXISTS public.get_payment_instructions();
DROP FUNCTION IF EXISTS public.set_payment_instructions(text,text,text,text);
DROP FUNCTION IF EXISTS public.start_bank_transfer(text);
DROP FUNCTION IF EXISTS public.submit_bank_transfer(uuid);
DROP FUNCTION IF EXISTS public.list_my_bank_transfers();
DROP FUNCTION IF EXISTS public.admin_list_bank_transfers();
DROP FUNCTION IF EXISTS public.admin_review_bank_transfer(uuid,boolean,text);
DROP FUNCTION IF EXISTS public.is_valid_turkish_iban(text);

NOTIFY pgrst, 'reload schema';
COMMIT;
