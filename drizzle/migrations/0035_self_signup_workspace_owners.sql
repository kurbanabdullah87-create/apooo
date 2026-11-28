-- Public sign-ups start as free workspace owners. Premium stays controlled by
-- has_full_access(); employee accounts use the internal @saha.local address.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  username_base text;
  profile_name text;
  initial_role public.app_role;
BEGIN
  username_base := lower(regexp_replace(
    coalesce(nullif(NEW.raw_user_meta_data->>'username', ''), split_part(coalesce(NEW.email, ''), '@', 1)),
    '[^a-zA-Z0-9._-]', '', 'g'
  ));
  username_base := left(coalesce(nullif(username_base, ''), 'user'), 13) || '-' || left(NEW.id::text, 10);
  profile_name := left(nullif(trim(coalesce(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    NEW.raw_user_meta_data->>'display_name',
    ''
  )), ''), 160);

  initial_role := CASE
    WHEN lower(coalesce(NEW.email, '')) LIKE '%@saha.local' THEN 'cirak'::public.app_role
    ELSE 'usta'::public.app_role
  END;

  INSERT INTO public.profiles(id, username, display_name, team_id)
  VALUES (NEW.id, username_base, profile_name, NEW.id);
  INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, initial_role);
  INSERT INTO public.business_profiles(team_id, name, is_default, created_by)
  VALUES (
    NEW.id,
    coalesce(nullif(btrim(profile_name), ''), split_part(coalesce(NEW.email, ''), '@', 1), 'Yevmiye'),
    true,
    NEW.id
  );
  RETURN NEW;
END;
$$;

-- Existing self-signups own their workspace (team_id = user_id). Restore their
-- owner role while preserving team-linked employee accounts and paid access.
DELETE FROM public.user_roles ur
USING public.profiles p, auth.users u
WHERE ur.user_id = p.id
  AND u.id = p.id
  AND ur.role = 'cirak'
  AND p.team_id = p.id
  AND lower(coalesce(u.email, '')) NOT LIKE '%@saha.local';

INSERT INTO public.user_roles(user_id, role)
SELECT p.id, 'usta'::public.app_role
FROM public.profiles p
JOIN auth.users u ON u.id = p.id
WHERE p.team_id = p.id
  AND lower(coalesce(u.email, '')) NOT LIKE '%@saha.local'
  AND NOT EXISTS (
    SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.id AND ur.role = 'usta'
  )
ON CONFLICT (user_id, role) DO NOTHING;
