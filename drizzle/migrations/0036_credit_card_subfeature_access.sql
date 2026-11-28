-- Admin-configurable free-plan controls for each credit-card installment action.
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
  ('taksit_kart_ekleme',false),
  ('taksit_plan_ekleme',false),
  ('taksit_odeme_kaydi',false)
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

CREATE OR REPLACE FUNCTION public.require_credit_card_subfeature_access()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE feature text;
BEGIN
  IF session_user IN ('postgres','supabase_admin') OR auth.role()='service_role' OR public.has_full_access() THEN
    RETURN NEW;
  END IF;
  IF TG_OP='INSERT' THEN
    feature := CASE NEW.record_kind
      WHEN 'card' THEN 'taksit_kart_ekleme'
      WHEN 'purchase' THEN 'taksit_plan_ekleme'
      ELSE NULL
    END;
    IF feature IS NOT NULL AND NOT public.has_module_access(feature) THEN
      RAISE EXCEPTION 'Bu kredi kartı özelliği ücretsiz planda açık değil.' USING ERRCODE='42501';
    END IF;
  ELSIF TG_OP='UPDATE' AND NEW.record_kind='purchase'
    AND NEW.payload->'payments' IS DISTINCT FROM OLD.payload->'payments'
    AND NOT public.has_module_access('taksit_odeme_kaydi') THEN
    RAISE EXCEPTION 'Kart taksiti ödeme kaydı Premium özelliğidir.' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.require_credit_card_subfeature_access() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS require_credit_card_subfeature_access ON public.credit_card_records;
CREATE TRIGGER require_credit_card_subfeature_access
  BEFORE INSERT OR UPDATE ON public.credit_card_records
  FOR EACH ROW EXECUTE FUNCTION public.require_credit_card_subfeature_access();

NOTIFY pgrst, 'reload schema';
COMMIT;
