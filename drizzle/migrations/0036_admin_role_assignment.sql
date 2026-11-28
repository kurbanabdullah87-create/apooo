CREATE OR REPLACE FUNCTION public.admin_list_authorized_emails()
RETURNS TABLE(email text, enabled boolean, is_admin boolean, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_app_admin() THEN RAISE EXCEPTION 'Yetkisiz'; END IF;
  RETURN QUERY
    SELECT a.email, a.enabled, a.is_admin, a.created_at
    FROM public.authorized_emails a
    ORDER BY a.is_admin DESC, a.enabled DESC, a.email;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_email_admin(_email text, _is_admin boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  normalized_email text := lower(btrim(coalesce(_email, '')));
  target_user uuid;
  current_email text;
  target_is_admin boolean;
BEGIN
  IF NOT public.is_app_admin() THEN RAISE EXCEPTION 'Yetkisiz'; END IF;
  IF normalized_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' OR length(normalized_email) > 254 THEN
    RAISE EXCEPTION 'Geçerli bir e-posta adresi girin.';
  END IF;
  SELECT lower(u.email) INTO current_email FROM auth.users u WHERE u.id = auth.uid();
  IF normalized_email = current_email AND NOT _is_admin THEN
    RAISE EXCEPTION 'Kendi yönetici yetkinizi bu ekrandan kaldıramazsınız.';
  END IF;

  IF _is_admin THEN
    SELECT u.id INTO target_user FROM auth.users u
      WHERE lower(u.email) = normalized_email AND u.email_confirmed_at IS NOT NULL LIMIT 1;
    IF target_user IS NULL THEN RAISE EXCEPTION 'Önce bu e-posta ile kayıtlı, doğrulanmış bir hesap olmalı.'; END IF;
    INSERT INTO public.authorized_emails(email, enabled, is_admin, created_by, updated_at)
      VALUES (normalized_email, true, true, auth.uid(), now())
      ON CONFLICT (email) DO UPDATE SET enabled = true, is_admin = true, updated_at = now();
    DELETE FROM public.user_roles WHERE user_id = target_user AND role = 'cirak';
    INSERT INTO public.user_roles(user_id, role) VALUES (target_user, 'usta') ON CONFLICT (user_id, role) DO NOTHING;
    RETURN;
  END IF;

  SELECT a.is_admin INTO STRICT target_is_admin
    FROM public.authorized_emails a WHERE a.email = normalized_email;
  IF target_is_admin AND (SELECT count(*) FROM public.authorized_emails a WHERE a.enabled AND a.is_admin) <= 1 THEN
    RAISE EXCEPTION 'Son yönetici hesabı kaldırılamaz.';
  END IF;
  UPDATE public.authorized_emails SET is_admin = false, updated_at = now() WHERE email = normalized_email;
END;
$$;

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
    IF confirmed_user IS NULL THEN RAISE EXCEPTION 'Önce bu e-posta ile kayıtlı, doğrulanmış bir hesap olmalı.'; END IF;
    INSERT INTO public.authorized_emails(email, enabled, is_admin, created_by, updated_at)
      VALUES (normalized_email, true, false, auth.uid(), now())
      ON CONFLICT (email) DO UPDATE SET enabled = true, updated_at = now();
    DELETE FROM public.user_roles WHERE user_id = confirmed_user AND role = 'cirak';
    INSERT INTO public.user_roles(user_id, role) VALUES (confirmed_user, 'usta') ON CONFLICT (user_id, role) DO NOTHING;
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

REVOKE ALL ON FUNCTION public.admin_list_authorized_emails() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_email_admin(text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_authorized_email(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_authorized_emails() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_email_admin(text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_authorized_email(text, boolean) TO authenticated;
