-- Keep customer credit limits and collection controls behind an admin-managed free-plan switch.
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

INSERT INTO public.free_feature_access(feature_key,enabled)
VALUES ('cari_kredi_kontrolu',false)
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

CREATE OR REPLACE FUNCTION public.require_enabled_customer_credit_controls()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF session_user IN ('postgres','supabase_admin') OR auth.role()='service_role' OR public.has_full_access() THEN
    IF TG_OP='DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  IF NOT public.has_module_access('cari_kredi_kontrolu') AND (
    NEW.credit_limit IS DISTINCT FROM CASE WHEN TG_OP='INSERT' THEN 0::numeric ELSE OLD.credit_limit END OR
    NEW.payment_due_days IS DISTINCT FROM CASE WHEN TG_OP='INSERT' THEN 15 ELSE OLD.payment_due_days END OR
    NEW.is_blocked IS DISTINCT FROM CASE WHEN TG_OP='INSERT' THEN false ELSE OLD.is_blocked END
  ) THEN
    RAISE EXCEPTION 'Cari kredi limiti, vade ve bloke ayarları Premium özelliğidir.' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.require_enabled_customer_credit_controls() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS require_enabled_customer_credit_controls ON public.customers;
CREATE TRIGGER require_enabled_customer_credit_controls
  BEFORE INSERT OR UPDATE OR DELETE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.require_enabled_customer_credit_controls();

NOTIFY pgrst, 'reload schema';
COMMIT;
