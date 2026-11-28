CREATE OR REPLACE FUNCTION public.set_authorized_email(_email text, _enabled boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE normalized_email text := lower(btrim(coalesce(_email, ''))); confirmed_user uuid;
BEGIN
  IF NOT public.is_app_admin() THEN RAISE EXCEPTION 'Yetkisiz'; END IF;
  IF normalized_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' OR length(normalized_email) > 254 THEN
    RAISE EXCEPTION 'Geçerli bir e-posta adresi girin.';
  END IF;
  IF _enabled THEN
    SELECT id INTO confirmed_user FROM auth.users
      WHERE lower(email) = normalized_email AND email_confirmed_at IS NOT NULL LIMIT 1;
    INSERT INTO public.authorized_emails(email, enabled, is_admin, created_by, updated_at)
      VALUES (normalized_email, true, false, auth.uid(), now())
      ON CONFLICT (email) DO UPDATE SET enabled = true, updated_at = now();
    IF confirmed_user IS NOT NULL THEN
      DELETE FROM public.user_roles WHERE user_id = confirmed_user AND role = 'cirak';
      INSERT INTO public.user_roles(user_id, role) VALUES (confirmed_user, 'usta') ON CONFLICT (user_id, role) DO NOTHING;
    END IF;
    RETURN;
  END IF;
  IF normalized_email = lower((SELECT email FROM auth.users WHERE id = auth.uid())) THEN
    RAISE EXCEPTION 'Kendi yönetici erişiminizi bu ekrandan kaldıramazsınız.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.authorized_emails a WHERE a.email = normalized_email AND a.enabled AND a.is_admin)
    AND (SELECT count(*) FROM public.authorized_emails a WHERE a.enabled AND a.is_admin) <= 1 THEN
    RAISE EXCEPTION 'Son yönetici hesabı kaldırılamaz.';
  END IF;
  UPDATE public.authorized_emails SET enabled = false, updated_at = now() WHERE email = normalized_email;
  SELECT id INTO confirmed_user FROM auth.users WHERE lower(email) = normalized_email LIMIT 1;
  IF confirmed_user IS NOT NULL THEN
    DELETE FROM public.user_roles WHERE user_id = confirmed_user AND role = 'usta';
    INSERT INTO public.user_roles(user_id, role) VALUES (confirmed_user, 'cirak') ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_authorized_email(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_authorized_email(text, boolean) TO authenticated;
