-- Admin controls the higher-detail tools that sit inside otherwise usable modules.
BEGIN;

ALTER TABLE public.free_feature_access
  DROP CONSTRAINT IF EXISTS free_feature_access_feature_key_check;
ALTER TABLE public.free_feature_access
  ADD CONSTRAINT free_feature_access_feature_key_check CHECK (feature_key IN (
    'panel','isler','cari','yevmiye','giderler','ayarlar','banka','taksitler','muzik',
    'randevu','ekipman','stok','doviz','rapor','alim','puantaj','hava','hesaplayici',
    'gider_yakit','gider_yemek','gider_hirdavat','gider_vergi','gider_fis','gider_is_baglantisi','gider_butce',
    'cari_kredi_kontrolu','panel_finans_grafik','isler_kar_marji','randevu_rota','puantaj_csv','hesaplayici_gecmis','muzik_istatistik',
    'taksit_kart_ekleme','taksit_plan_ekleme','taksit_odeme_kaydi'
  ));

INSERT INTO public.free_feature_access(feature_key,enabled) VALUES
  ('muzik',true),
  ('panel_finans_grafik',false),('isler_kar_marji',false),('randevu_rota',false),
  ('puantaj_csv',false),('hesaplayici_gecmis',false),('muzik_istatistik',false)
ON CONFLICT (feature_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.admin_set_free_feature(_feature text, _enabled boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_app_admin() THEN RAISE EXCEPTION 'Bu ayar yalnızca yönetici tarafından değiştirilebilir.'; END IF;
  IF _feature NOT IN (
    'panel','isler','cari','yevmiye','giderler','ayarlar','banka','taksitler','muzik',
    'randevu','ekipman','stok','doviz','rapor','alim','puantaj','hava','hesaplayici',
    'gider_yakit','gider_yemek','gider_hirdavat','gider_vergi','gider_fis','gider_is_baglantisi','gider_butce',
    'cari_kredi_kontrolu','panel_finans_grafik','isler_kar_marji','randevu_rota','puantaj_csv','hesaplayici_gecmis','muzik_istatistik',
    'taksit_kart_ekleme','taksit_plan_ekleme','taksit_odeme_kaydi'
  ) THEN RAISE EXCEPTION 'Bilinmeyen özellik.'; END IF;
  INSERT INTO public.free_feature_access(feature_key,enabled,updated_by,updated_at)
    VALUES (_feature,coalesce(_enabled,false),auth.uid(),now())
    ON CONFLICT (feature_key) DO UPDATE SET enabled=excluded.enabled,updated_by=excluded.updated_by,updated_at=now();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_plan_catalog()
RETURNS TABLE(plan_code text, amount numeric, currency text, interval_months integer, features text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.plan_code,p.amount,p.currency,p.interval_months,
    CASE p.plan_code
      WHEN 'free' THEN ARRAY[
        'Süresiz ücretsiz kullanım; temel iş, müşteri, cari ve gider kaydı',
        'Gider kaydı: tutar, tarih ve açıklama ücretsiz',
        'Ücretsiz modül ve ayrıntı izinleri yönetici tarafından ayrı ayrı belirlenir'
      ]::text[] || coalesce((
        SELECT array_agg(CASE f.feature_key
          WHEN 'panel' THEN 'Ücretsiz bölüm: Ana panel'
          WHEN 'isler' THEN 'Ücretsiz bölüm: İşler'
          WHEN 'cari' THEN 'Ücretsiz bölüm: Cari hesaplar'
          WHEN 'yevmiye' THEN 'Ücretsiz bölüm: Yevmiye'
          WHEN 'giderler' THEN 'Ücretsiz bölüm: Giderler'
          WHEN 'ayarlar' THEN 'Ücretsiz bölüm: Ayarlar'
          WHEN 'banka' THEN 'Ücretsiz bölüm: Banka hareketleri'
          WHEN 'taksitler' THEN 'Ücretsiz bölüm: Taksitler'
          WHEN 'muzik' THEN 'Ücretsiz bölüm: Müzik bağlantıları'
          WHEN 'randevu' THEN 'Ücretsiz bölüm: Randevular'
          WHEN 'ekipman' THEN 'Ücretsiz bölüm: Ekipman'
          WHEN 'stok' THEN 'Ücretsiz bölüm: Stok'
          WHEN 'doviz' THEN 'Ücretsiz bölüm: Döviz'
          WHEN 'rapor' THEN 'Ücretsiz bölüm: Raporlar'
          WHEN 'alim' THEN 'Ücretsiz bölüm: Alımlar'
          WHEN 'puantaj' THEN 'Ücretsiz bölüm: Puantaj'
          WHEN 'hava' THEN 'Ücretsiz bölüm: Hava durumu'
          WHEN 'hesaplayici' THEN 'Ücretsiz bölüm: Hesaplayıcı'
          WHEN 'gider_yakit' THEN 'Gider kategorisi: Yakıt'
          WHEN 'gider_yemek' THEN 'Gider kategorisi: Yemek'
          WHEN 'gider_hirdavat' THEN 'Gider kategorisi: Hırdavat'
          WHEN 'gider_vergi' THEN 'Gider kategorisi: Vergi'
          WHEN 'gider_fis' THEN 'Gider fişi fotoğrafı ve 500 ₺ üzeri fiş zorunluluğu'
          WHEN 'gider_is_baglantisi' THEN 'Gideri işe bağlama ve kârlılık hesabı'
          WHEN 'gider_butce' THEN 'Aylık/yıllık gider limitleri ve uyarıları'
          WHEN 'cari_kredi_kontrolu' THEN 'Cari kredi limiti, ödeme vadesi ve bloke kontrolü'
          WHEN 'panel_finans_grafik' THEN 'Ana panel ayrıntılı finans grafikleri'
          WHEN 'isler_kar_marji' THEN 'İş maliyeti ve kâr marjı uyarıları'
          WHEN 'randevu_rota' THEN 'Randevu rota sıralama'
          WHEN 'puantaj_csv' THEN 'Puantaj CSV dışa aktarma'
          WHEN 'hesaplayici_gecmis' THEN 'Hesaplama geçmişi ve iş şablonları'
          WHEN 'muzik_istatistik' THEN 'Müzik dinleme süresi ve istatistikleri'
        END ORDER BY f.feature_key)
        FROM public.free_feature_access f WHERE f.enabled
          AND (f.feature_key NOT IN ('gider_yakit','gider_yemek','gider_hirdavat','gider_vergi','gider_fis','gider_is_baglantisi','gider_butce')
            OR EXISTS (SELECT 1 FROM public.free_feature_access parent WHERE parent.feature_key='giderler' AND parent.enabled))
          AND (f.feature_key <> 'cari_kredi_kontrolu' OR EXISTS (SELECT 1 FROM public.free_feature_access parent WHERE parent.feature_key='cari' AND parent.enabled))
          AND (f.feature_key <> 'panel_finans_grafik' OR EXISTS (SELECT 1 FROM public.free_feature_access parent WHERE parent.feature_key='panel' AND parent.enabled))
          AND (f.feature_key <> 'isler_kar_marji' OR EXISTS (SELECT 1 FROM public.free_feature_access parent WHERE parent.feature_key='isler' AND parent.enabled))
          AND (f.feature_key <> 'randevu_rota' OR EXISTS (SELECT 1 FROM public.free_feature_access parent WHERE parent.feature_key='randevu' AND parent.enabled))
          AND (f.feature_key <> 'puantaj_csv' OR EXISTS (SELECT 1 FROM public.free_feature_access parent WHERE parent.feature_key='puantaj' AND parent.enabled))
          AND (f.feature_key <> 'hesaplayici_gecmis' OR EXISTS (SELECT 1 FROM public.free_feature_access parent WHERE parent.feature_key='hesaplayici' AND parent.enabled))
          AND (f.feature_key <> 'muzik_istatistik' OR EXISTS (SELECT 1 FROM public.free_feature_access parent WHERE parent.feature_key='muzik' AND parent.enabled))
      ), ARRAY[]::text[])
      ELSE ARRAY[
        'Ücretsiz planda açık olan tüm modül ve alt özellikler',
        'Tüm gider kategorileri, fiş fotoğrafları ve işe bağlı maliyetler',
        'Aylık/yıllık gider limitleri, bütçe kullanım yüzdeleri ve eşik uyarıları',
        'Banka hareketleri kasası ve ayrıntılı banka raporları',
        'Taksit, borç/alacak ve kredi kartı ödeme planları',
        'Randevu, ekipman, bakım, puantaj, stok ve gelişmiş raporlama',
        'Yönetici tarafından süreli veya süresiz ücretsiz Premium erişimi verilebilir'
      ]::text[]
    END
  FROM public.plan_pricing p
  ORDER BY CASE p.plan_code WHEN 'free' THEN 0 WHEN 'premium_monthly' THEN 1 ELSE 2 END;
$$;
REVOKE ALL ON FUNCTION public.get_plan_catalog() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_plan_catalog() TO authenticated,anon;

NOTIFY pgrst, 'reload schema';
COMMIT;
