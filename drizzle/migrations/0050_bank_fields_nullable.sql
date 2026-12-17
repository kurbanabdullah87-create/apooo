BEGIN;

DO $$
DECLARE field record;
BEGIN
  FOR field IN
    SELECT fields.table_name, fields.column_name
    FROM (VALUES
      ('bank_accounts','bank_name'),('bank_accounts','account_name'),('bank_accounts','iban'),('bank_accounts','account_no'),
      ('bank_accounts','account_number'),('bank_accounts','branch'),('bank_accounts','branch_name'),('bank_accounts','branch_code'),
      ('payment_settings','bank_name'),('payment_settings','account_name'),('payment_settings','iban')
    ) AS fields(table_name,column_name)
    WHERE EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema='public' AND c.table_name=fields.table_name
        AND c.column_name=fields.column_name AND c.is_nullable='NO'
    )
  LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP NOT NULL', field.table_name, field.column_name);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_free_feature(_feature text, _enabled boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_app_admin() THEN RAISE EXCEPTION 'Bu ayar yalnızca yönetici tarafından değiştirilebilir.'; END IF;
  IF _feature NOT IN (
    'panel','isler','cari','yevmiye','giderler','ayarlar','banka','taksitler',
    'randevu','ekipman','stok','doviz','rapor','alim','puantaj','hava','hesaplayici',
    'gider_yakit','gider_yemek','gider_hirdavat','gider_vergi','gider_fis','gider_is_baglantisi','gider_butce',
    'cari_kredi_kontrolu','panel_finans_grafik','isler_kar_marji','randevu_rota','puantaj_csv','hesaplayici_gecmis',
    'taksit_kart_ekleme','taksit_plan_ekleme','taksit_odeme_kaydi'
  ) THEN RAISE EXCEPTION 'Bilinmeyen özellik.'; END IF;
  INSERT INTO public.free_feature_access(feature_key,enabled,updated_by,updated_at)
    VALUES (_feature,coalesce(_enabled,false),auth.uid(),now())
    ON CONFLICT (feature_key) DO UPDATE SET enabled=excluded.enabled,updated_by=excluded.updated_by,updated_at=now();
END;
$$;

CREATE OR REPLACE FUNCTION public.require_premium_financial_module()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF session_user IN ('postgres','supabase_admin') OR auth.role() = 'service_role' OR public.has_full_access() THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Premium erişim gerekir: taksit modülü';
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
