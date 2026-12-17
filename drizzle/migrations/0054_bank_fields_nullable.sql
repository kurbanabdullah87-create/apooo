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
