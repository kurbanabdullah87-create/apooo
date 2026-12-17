CREATE OR REPLACE FUNCTION public.get_current_module_access()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_object_agg(m.module_key,
    CASE WHEN public.is_app_admin() THEN true ELSE coalesce(p.enabled, true) END), '{}'::jsonb)
  FROM (VALUES
    ('panel'),('isler'),('cari'),('yevmiye'),('ekipman'),('doviz'),('banka'),('borc'),
    ('giderler'),('randevu'),('rapor'),('hesaplayici'),('alim'),('puantaj'),('hava'),
    ('ayarlar'),('premium')
  ) AS m(module_key)
  LEFT JOIN public.authorized_email_module_access p
    ON p.email = (SELECT lower(u.email) FROM auth.users u WHERE u.id = auth.uid())
    AND p.module_key = m.module_key
  WHERE auth.uid() IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_current_module_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_current_module_access() TO authenticated;
