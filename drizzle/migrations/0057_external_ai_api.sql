-- External AI API keys: only hashes are persisted.
CREATE TABLE public.external_ai_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  prefix text NOT NULL CHECK (char_length(prefix) BETWEEN 4 AND 16),
  key_hash text NOT NULL UNIQUE CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  last_used_at timestamptz
);
ALTER TABLE public.external_ai_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_ai_keys FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.external_ai_keys FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.external_ai_keys TO service_role;

-- Serialize creation and rotation per user so the active-key cap is atomic.
CREATE FUNCTION public.create_external_ai_key(
  p_user_id uuid, p_label text, p_prefix text, p_key_hash text, p_replace uuid DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE new_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  IF p_replace IS NOT NULL THEN
    UPDATE public.external_ai_keys SET revoked_at = now()
      WHERE id = p_replace AND user_id = p_user_id AND revoked_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'key_not_found'; END IF;
  END IF;
  IF (SELECT count(*) FROM public.external_ai_keys WHERE user_id = p_user_id AND revoked_at IS NULL) >= 5 THEN
    RAISE EXCEPTION 'key_limit';
  END IF;
  INSERT INTO public.external_ai_keys(user_id, label, prefix, key_hash)
    VALUES (p_user_id, p_label, p_prefix, p_key_hash) RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_external_ai_key(uuid, text, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_external_ai_key(uuid, text, text, text, uuid) TO service_role;

-- Metadata only: no prompt, response, or secret is stored.
CREATE TABLE public.external_ai_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  key_id uuid REFERENCES public.external_ai_keys(id) ON DELETE SET NULL,
  model text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed')),
  input_tokens integer CHECK (input_tokens >= 0),
  output_tokens integer CHECK (output_tokens >= 0),
  estimated_cost_usd numeric(16,8) CHECK (estimated_cost_usd >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX external_ai_usage_user_created_idx ON public.external_ai_usage (user_id, created_at DESC);
ALTER TABLE public.external_ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_ai_usage FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.external_ai_usage FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.external_ai_usage TO service_role;
