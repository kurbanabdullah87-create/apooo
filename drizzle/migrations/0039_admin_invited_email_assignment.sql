-- Admins can authorize an email before its owner finishes registering.
-- is_app_admin() grants access after signup and email confirmation.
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
  IF _is_admin IS NULL THEN RAISE EXCEPTION 'Yönetici durumu belirtilmeli.'; END IF;
  IF normalized_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' OR length(normalized_email) > 254 THEN
    RAISE EXCEPTION 'Geçerli bir e-posta adresi girin.';
  END IF;
  SELECT lower(u.email) INTO current_email FROM auth.users u WHERE u.id = auth.uid();
  IF normalized_email = current_email AND NOT _is_admin THEN
    RAISE EXCEPTION 'Kendi yönetici yetkinizi bu ekrandan kaldıramazsınız.';
  END IF;

  IF _is_admin THEN
    SELECT u.id INTO target_user FROM auth.users u WHERE lower(u.email) = normalized_email LIMIT 1;
    INSERT INTO public.authorized_emails(email, enabled, is_admin, created_by, updated_at)
      VALUES (normalized_email, true, true, auth.uid(), now())
      ON CONFLICT (email) DO UPDATE SET enabled = true, is_admin = true, updated_at = now();
    IF target_user IS NOT NULL THEN
      DELETE FROM public.user_roles WHERE user_id = target_user AND role = 'cirak';
      INSERT INTO public.user_roles(user_id, role) VALUES (target_user, 'usta') ON CONFLICT (user_id, role) DO NOTHING;
    END IF;
    RETURN;
  END IF;

  SELECT a.is_admin INTO target_is_admin FROM public.authorized_emails a WHERE a.email = normalized_email;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bu e-posta yetkili listesinde bulunamadı.'; END IF;
  IF target_is_admin AND (SELECT count(*) FROM public.authorized_emails a WHERE a.enabled AND a.is_admin) <= 1 THEN
    RAISE EXCEPTION 'Son yönetici hesabı kaldırılamaz.';
  END IF;
  UPDATE public.authorized_emails SET is_admin = false, updated_at = now() WHERE email = normalized_email;
END;
$$;

COMMENT ON FUNCTION public.admin_set_email_admin(text, boolean) IS 'admin role assignment supports invited emails';
REVOKE ALL ON FUNCTION public.admin_set_email_admin(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_email_admin(text, boolean) TO authenticated;
