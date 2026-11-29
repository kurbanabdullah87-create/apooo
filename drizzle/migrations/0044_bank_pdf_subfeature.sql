BEGIN;

ALTER TABLE public.free_feature_access
  DROP CONSTRAINT IF EXISTS free_feature_access_feature_key_check;
ALTER TABLE public.free_feature_access
  ADD CONSTRAINT free_feature_access_feature_key_check CHECK (feature_key IN (
    'panel','isler','cari','yevmiye','giderler','ayarlar','banka','taksitler','muzik',
    'randevu','ekipman','stok','doviz','rapor','alim','puantaj','hava','hesaplayici',
    'gider_yakit','gider_yemek','gider_hirdavat','gider_vergi','gider_fis','gider_is_baglantisi','gider_butce',
    'cari_kredi_kontrolu','panel_finans_grafik','isler_kar_marji','randevu_rota','puantaj_csv','hesaplayici_gecmis','muzik_istatistik',
    'taksit_kart_ekleme','taksit_plan_ekleme','taksit_odeme_kaydi','banka_pdf_raporu'
  ));

INSERT INTO public.free_feature_access(feature_key,enabled) VALUES ('banka_pdf_raporu',false)
ON CONFLICT (feature_key) DO NOTHING;
UPDATE public.free_feature_access SET enabled=true,updated_at=now() WHERE feature_key='banka';
UPDATE public.free_feature_access SET enabled=false,updated_at=now() WHERE feature_key IN ('muzik','muzik_istatistik');

CREATE OR REPLACE FUNCTION public.admin_set_free_feature(_feature text, _enabled boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_app_admin() THEN RAISE EXCEPTION 'Bu ayar yalnızca yönetici tarafından değiştirilebilir.'; END IF;
  IF _feature NOT IN (
    'panel','isler','cari','yevmiye','giderler','ayarlar','banka','taksitler','muzik',
    'randevu','ekipman','stok','doviz','rapor','alim','puantaj','hava','hesaplayici',
    'gider_yakit','gider_yemek','gider_hirdavat','gider_vergi','gider_fis','gider_is_baglantisi','gider_butce',
    'cari_kredi_kontrolu','panel_finans_grafik','isler_kar_marji','randevu_rota','puantaj_csv','hesaplayici_gecmis','muzik_istatistik',
    'taksit_kart_ekleme','taksit_plan_ekleme','taksit_odeme_kaydi','banka_pdf_raporu'
  ) THEN RAISE EXCEPTION 'Bilinmeyen özellik.'; END IF;
  INSERT INTO public.free_feature_access(feature_key,enabled,updated_by,updated_at)
    VALUES (_feature,coalesce(_enabled,false),auth.uid(),now())
    ON CONFLICT (feature_key) DO UPDATE SET enabled=excluded.enabled,updated_by=excluded.updated_by,updated_at=now();
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_set_free_feature(text,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
