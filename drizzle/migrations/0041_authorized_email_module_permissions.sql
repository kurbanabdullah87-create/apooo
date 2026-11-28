CREATE TABLE IF NOT EXISTS public.authorized_email_module_access (
  email text NOT NULL REFERENCES public.authorized_emails(email) ON DELETE CASCADE,
  module_key text NOT NULL CHECK (module_key IN (
    'panel','isler','cari','yevmiye','ekipman','doviz','banka','borc','giderler',
    'randevu','rapor','hesaplayici','alim','puantaj','hava','muzik','ayarlar','premium'
  )),
  enabled boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (email, module_key)
);
ALTER TABLE public.authorized_email_module_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authorized_email_module_access FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.authorized_email_module_access FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.authorized_email_module_access TO service_role;

CREATE OR REPLACE FUNCTION public.get_current_module_access()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_object_agg(m.module_key,
    CASE WHEN public.is_app_admin() THEN true ELSE coalesce(p.enabled, true) END), '{}'::jsonb)
  FROM (VALUES
    ('panel'),('isler'),('cari'),('yevmiye'),('ekipman'),('doviz'),('banka'),('borc'),
    ('giderler'),('randevu'),('rapor'),('hesaplayici'),('alim'),('puantaj'),('hava'),
    ('muzik'),('ayarlar'),('premium')
  ) AS m(module_key)
  LEFT JOIN public.authorized_email_module_access p
    ON p.email = (SELECT lower(u.email) FROM auth.users u WHERE u.id = auth.uid())
    AND p.module_key = m.module_key
  WHERE auth.uid() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_authorized_module_access()
RETURNS TABLE(email text, enabled boolean, is_admin boolean, registered boolean, email_confirmed boolean, module_access jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_app_admin() THEN RAISE EXCEPTION 'Bu izinler yalnızca yönetici tarafından görüntülenebilir.'; END IF;
  RETURN QUERY
    SELECT a.email, a.enabled, a.is_admin, (u.id IS NOT NULL), (u.email_confirmed_at IS NOT NULL),
      coalesce(jsonb_object_agg(m.module_key, coalesce(p.enabled, true)), '{}'::jsonb)
    FROM public.authorized_emails a
    LEFT JOIN auth.users u ON lower(u.email) = a.email
    CROSS JOIN (VALUES
      ('panel'),('isler'),('cari'),('yevmiye'),('ekipman'),('doviz'),('banka'),('borc'),
      ('giderler'),('randevu'),('rapor'),('hesaplayici'),('alim'),('puantaj'),('hava'),
      ('muzik'),('ayarlar'),('premium')
    ) AS m(module_key)
    LEFT JOIN public.authorized_email_module_access p
      ON p.email = a.email AND p.module_key = m.module_key
    GROUP BY a.email, a.enabled, a.is_admin, u.id, u.email_confirmed_at
    ORDER BY a.is_admin DESC, a.enabled DESC, a.email;
END;
$$;

-- Apply the per-account module restriction inside existing RLS policies too.
CREATE OR REPLACE FUNCTION public.has_module_access(_feature text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.is_app_admin()
    OR (
      coalesce((
        SELECT p.enabled
        FROM public.authorized_email_module_access p
        JOIN auth.users u ON u.id = auth.uid() AND lower(u.email) = p.email
        WHERE p.module_key = CASE
          WHEN _feature LIKE 'gider\_%' ESCAPE '\' THEN 'giderler'
          WHEN _feature IN ('taksitler','taksit_kart_ekleme','taksit_plan_ekleme','taksit_odeme_kaydi') THEN 'borc'
          WHEN _feature = 'cari_kredi_kontrolu' THEN 'cari'
          WHEN _feature = 'panel_finans_grafik' THEN 'panel'
          WHEN _feature = 'isler_kar_marji' THEN 'isler'
          WHEN _feature = 'randevu_rota' THEN 'randevu'
          WHEN _feature = 'puantaj_csv' THEN 'puantaj'
          WHEN _feature = 'hesaplayici_gecmis' THEN 'hesaplayici'
          WHEN _feature = 'muzik_istatistik' THEN 'muzik'
          ELSE _feature
        END
      ), true)
      AND (
        public.has_full_access()
        OR EXISTS (SELECT 1 FROM public.free_feature_access f WHERE f.feature_key = _feature AND f.enabled)
      )
    )
  );
$$;
REVOKE ALL ON FUNCTION public.has_module_access(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_module_access(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_authorized_module_access(_email text, _module text, _enabled boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE normalized_email text := lower(btrim(coalesce(_email, '')));
BEGIN
  IF NOT public.is_app_admin() THEN RAISE EXCEPTION 'Bu izinleri yalnızca yönetici değiştirebilir.'; END IF;
  IF _enabled IS NULL THEN RAISE EXCEPTION 'İzin durumu belirtilmeli.'; END IF;
  IF _module NOT IN (
    'panel','isler','cari','yevmiye','ekipman','doviz','banka','borc','giderler',
    'randevu','rapor','hesaplayici','alim','puantaj','hava','muzik','ayarlar','premium'
  ) THEN RAISE EXCEPTION 'Bilinmeyen bölüm.'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.authorized_emails a
    WHERE a.email = normalized_email AND a.enabled AND NOT a.is_admin
  ) THEN RAISE EXCEPTION 'Yalnızca erişimi açık yönetici olmayan hesapların izinleri düzenlenebilir.'; END IF;
  INSERT INTO public.authorized_email_module_access(email, module_key, enabled, updated_by, updated_at)
    VALUES (normalized_email, _module, _enabled, auth.uid(), now())
    ON CONFLICT (email, module_key) DO UPDATE
      SET enabled = excluded.enabled, updated_by = excluded.updated_by, updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_authorized_email(_email text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  normalized_email text := lower(btrim(coalesce(_email, '')));
  target_is_admin boolean;
  current_email text;
BEGIN
  IF NOT public.is_app_admin() THEN RAISE EXCEPTION 'Yetki kayıtlarını yalnızca yönetici silebilir.'; END IF;
  SELECT lower(u.email) INTO current_email FROM auth.users u WHERE u.id = auth.uid();
  IF normalized_email = current_email THEN RAISE EXCEPTION 'Kendi yetki kaydınızı silemezsiniz.'; END IF;
  SELECT a.is_admin INTO target_is_admin FROM public.authorized_emails a WHERE a.email = normalized_email;
  IF NOT FOUND THEN RAISE EXCEPTION 'Yetki kaydı bulunamadı.'; END IF;
  IF target_is_admin AND (SELECT count(*) FROM public.authorized_emails a WHERE a.enabled AND a.is_admin) <= 1 THEN
    RAISE EXCEPTION 'Son yönetici hesabının yetki kaydı silinemez.';
  END IF;
  DELETE FROM public.authorized_emails WHERE email = normalized_email;
END;
$$;

REVOKE ALL ON FUNCTION public.get_current_module_access() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_list_authorized_module_access() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_authorized_module_access(text, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_delete_authorized_email(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_current_module_access() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_authorized_module_access() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_authorized_module_access(text, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_authorized_email(text) TO authenticated;
