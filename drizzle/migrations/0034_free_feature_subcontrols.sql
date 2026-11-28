-- Fine-grained free-plan controls for expense details. Existing records remain intact.
BEGIN;

ALTER TABLE public.free_feature_access
  DROP CONSTRAINT IF EXISTS free_feature_access_feature_key_check;
ALTER TABLE public.free_feature_access
  ADD CONSTRAINT free_feature_access_feature_key_check CHECK (feature_key IN (
    'panel','isler','cari','yevmiye','giderler','ayarlar','banka','taksitler',
    'randevu','ekipman','stok','doviz','rapor','alim','puantaj','hava','hesaplayici','muzik',
    'gider_yakit','gider_yemek','gider_hirdavat','gider_vergi','gider_fis','gider_is_baglantisi','gider_butce',
    'cari_kredi_kontrolu','panel_finans_grafik','isler_kar_marji','randevu_rota','puantaj_csv','hesaplayici_gecmis','muzik_istatistik',
    'taksit_kart_ekleme','taksit_plan_ekleme','taksit_odeme_kaydi'
  ));

INSERT INTO public.free_feature_access(feature_key,enabled) VALUES
  ('gider_yakit',true),
  ('gider_yemek',false),
  ('gider_hirdavat',true),
  ('gider_vergi',true),
  ('gider_fis',false),
  ('gider_is_baglantisi',false),
  ('gider_butce',false)
ON CONFLICT (feature_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.admin_set_free_feature(_feature text, _enabled boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_app_admin() THEN RAISE EXCEPTION 'Bu ayar yalnızca yönetici tarafından değiştirilebilir.'; END IF;
  IF _feature NOT IN (
    'panel','isler','cari','yevmiye','giderler','ayarlar','banka','taksitler',
    'randevu','ekipman','stok','doviz','rapor','alim','puantaj','hava','hesaplayici','muzik',
    'gider_yakit','gider_yemek','gider_hirdavat','gider_vergi','gider_fis','gider_is_baglantisi','gider_butce',
    'cari_kredi_kontrolu','panel_finans_grafik','isler_kar_marji','randevu_rota','puantaj_csv','hesaplayici_gecmis','muzik_istatistik',
    'taksit_kart_ekleme','taksit_plan_ekleme','taksit_odeme_kaydi'
  ) THEN RAISE EXCEPTION 'Bilinmeyen özellik.'; END IF;
  INSERT INTO public.free_feature_access(feature_key,enabled,updated_by,updated_at)
    VALUES (_feature,coalesce(_enabled,false),auth.uid(),now())
    ON CONFLICT (feature_key) DO UPDATE SET enabled=excluded.enabled,updated_by=excluded.updated_by,updated_at=now();
END;
$$;

CREATE OR REPLACE FUNCTION public.require_enabled_expense_subfeature()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE category_feature text;
BEGIN
  IF session_user IN ('postgres','supabase_admin') OR auth.role()='service_role' OR public.has_full_access() THEN
    IF TG_OP='DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;

  category_feature := CASE NEW.category
    WHEN 'yakit' THEN 'gider_yakit'
    WHEN 'yemek' THEN 'gider_yemek'
    WHEN 'hirdavat' THEN 'gider_hirdavat'
    WHEN 'vergi' THEN 'gider_vergi'
    ELSE NULL
  END;
  IF category_feature IS NOT NULL
    AND (TG_OP='INSERT' OR NEW.category IS DISTINCT FROM OLD.category)
    AND NOT public.has_module_access(category_feature) THEN
    RAISE EXCEPTION 'Bu gider kategorisi ücretsiz planda açık değil.' USING ERRCODE='42501';
  END IF;
  IF NEW.receipt_photo_url IS NOT NULL
    AND (TG_OP='INSERT' OR NEW.receipt_photo_url IS DISTINCT FROM OLD.receipt_photo_url)
    AND NOT public.has_module_access('gider_fis') THEN
    RAISE EXCEPTION 'Fiş fotoğrafı Premium özelliğidir.' USING ERRCODE='42501';
  END IF;
  IF NEW.job_record_id IS NOT NULL
    AND (TG_OP='INSERT' OR NEW.job_record_id IS DISTINCT FROM OLD.job_record_id)
    AND NOT public.has_module_access('gider_is_baglantisi') THEN
    RAISE EXCEPTION 'Gideri işe bağlama Premium özelliğidir.' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.require_enabled_expense_subfeature() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS require_enabled_expense_subfeature ON public.expenses;
CREATE TRIGGER require_enabled_expense_subfeature
  BEFORE INSERT OR UPDATE OR DELETE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.require_enabled_expense_subfeature();

CREATE OR REPLACE FUNCTION public.require_enabled_expense_budget_write()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE target_kind text; target_payload jsonb;
BEGIN
  IF session_user IN ('postgres','supabase_admin') OR auth.role()='service_role' OR public.has_full_access() THEN
    IF TG_OP='DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP='DELETE' THEN
    target_kind := OLD.kind;
    target_payload := OLD.payload;
  ELSE
    target_kind := NEW.kind;
    target_payload := NEW.payload;
  END IF;
  IF target_kind='settings' AND target_payload->>'key'='expense-budgets'
    AND (NOT public.has_module_access('gider_butce') OR NOT public.has_module_access('giderler')) THEN
    RAISE EXCEPTION 'Gider limitleri Premium özelliğidir.' USING ERRCODE='42501';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.require_enabled_expense_budget_write() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS require_enabled_expense_budget_write ON public.work_records;
CREATE TRIGGER require_enabled_expense_budget_write
  BEFORE INSERT OR UPDATE OR DELETE ON public.work_records
  FOR EACH ROW EXECUTE FUNCTION public.require_enabled_expense_budget_write();

CREATE OR REPLACE FUNCTION public.get_plan_catalog()
RETURNS TABLE(plan_code text, amount numeric, currency text, interval_months integer, features text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.plan_code,p.amount,p.currency,p.interval_months,
    CASE p.plan_code
      WHEN 'free' THEN ARRAY[
        'Süresiz ücretsiz kullanım; temel iş, müşteri, cari ve gider kaydı',
        'Gider kaydı: tutar, tarih ve açıklama ücretsiz',
        'Ücretsiz modül ve ayrıntı izinleri yönetici tarafından ayrı ayrı belirlenir'
      ]::text[]
      || coalesce((
        SELECT array_agg(CASE f.feature_key
          WHEN 'panel' THEN 'Ücretsiz bölüm: Ana panel'
          WHEN 'isler' THEN 'Ücretsiz bölüm: İşler'
          WHEN 'cari' THEN 'Ücretsiz bölüm: Cari hesaplar'
          WHEN 'yevmiye' THEN 'Ücretsiz bölüm: Yevmiye'
          WHEN 'giderler' THEN 'Ücretsiz bölüm: Giderler'
          WHEN 'ayarlar' THEN 'Ücretsiz bölüm: Ayarlar'
          WHEN 'banka' THEN 'Ücretsiz bölüm: Banka hareketleri'
          WHEN 'taksitler' THEN 'Ücretsiz bölüm: Taksitler'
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
        END ORDER BY f.feature_key)
        FROM public.free_feature_access f WHERE f.enabled
          AND (f.feature_key NOT IN ('gider_yakit','gider_yemek','gider_hirdavat','gider_vergi','gider_fis','gider_is_baglantisi','gider_butce')
            OR EXISTS (SELECT 1 FROM public.free_feature_access parent WHERE parent.feature_key='giderler' AND parent.enabled))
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
