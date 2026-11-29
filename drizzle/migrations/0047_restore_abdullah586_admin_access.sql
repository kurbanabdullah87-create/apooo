BEGIN;

INSERT INTO public.authorized_emails(email, enabled, is_admin, created_by, updated_at)
VALUES ('abdullahkurban586@gmail.com', true, true, NULL, now())
ON CONFLICT (email) DO UPDATE
  SET enabled = true, is_admin = true, updated_at = now();

DO $$
DECLARE target_user uuid;
BEGIN
  SELECT id INTO target_user
  FROM auth.users
  WHERE lower(email) = 'abdullahkurban586@gmail.com'
    AND email_confirmed_at IS NOT NULL
  LIMIT 1;

  IF target_user IS NOT NULL THEN
    DELETE FROM public.user_roles WHERE user_id = target_user AND role = 'cirak';
    INSERT INTO public.user_roles(user_id, role)
    VALUES (target_user, 'usta'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
