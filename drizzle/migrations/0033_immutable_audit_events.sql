-- Record operational and financial changes without copying private field values.
CREATE TABLE IF NOT EXISTS public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL,
  actor_id uuid,
  table_name text NOT NULL CHECK (table_name IN (
    'customers', 'transactions', 'expenses', 'work_records', 'debt_records',
    'debt_installments', 'debt_payments', 'credit_card_records', 'bank_accounts'
  )),
  record_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
  profile_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_events_team_date_idx
  ON public.audit_events(team_id, occurred_at DESC);
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
-- Keep the migration/function owner exempt so the SECURITY DEFINER trigger can
-- append events; authenticated clients remain constrained by the read policy.
REVOKE ALL ON public.audit_events FROM PUBLIC, anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.audit_events FROM authenticated, service_role;
GRANT SELECT ON public.audit_events TO authenticated;
DROP POLICY IF EXISTS "team owner reads audit events" ON public.audit_events;
CREATE POLICY "team owner reads audit events" ON public.audit_events
  FOR SELECT TO authenticated
  USING (team_id = public.current_team() AND public.is_team_usta());

CREATE OR REPLACE FUNCTION public.capture_audit_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  affected jsonb;
  affected_team uuid;
  affected_actor uuid;
  affected_id uuid;
  affected_profile uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    affected := to_jsonb(OLD);
  ELSE
    affected := to_jsonb(NEW);
  END IF;
  affected_team := coalesce(nullif(affected->>'team_id', '')::uuid, public.current_team());
  affected_actor := coalesce(auth.uid(), nullif(affected->>'owner_id', '')::uuid, affected_team);
  affected_id := nullif(affected->>'id', '')::uuid;
  affected_profile := nullif(affected->>'profile_id', '')::uuid;

  IF affected_team IS NOT NULL AND affected_id IS NOT NULL THEN
    INSERT INTO public.audit_events(team_id, actor_id, table_name, record_id, operation, profile_id)
    VALUES (affected_team, affected_actor, TG_TABLE_NAME, affected_id, TG_OP, affected_profile);
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.capture_audit_event() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS audit_event_customers ON public.customers;
CREATE TRIGGER audit_event_customers AFTER INSERT OR UPDATE OR DELETE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.capture_audit_event();
DROP TRIGGER IF EXISTS audit_event_transactions ON public.transactions;
CREATE TRIGGER audit_event_transactions AFTER INSERT OR UPDATE OR DELETE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.capture_audit_event();
DROP TRIGGER IF EXISTS audit_event_expenses ON public.expenses;
CREATE TRIGGER audit_event_expenses AFTER INSERT OR UPDATE OR DELETE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.capture_audit_event();
DROP TRIGGER IF EXISTS audit_event_work_records ON public.work_records;
CREATE TRIGGER audit_event_work_records AFTER INSERT OR UPDATE OR DELETE ON public.work_records
  FOR EACH ROW EXECUTE FUNCTION public.capture_audit_event();
DROP TRIGGER IF EXISTS audit_event_debt_records ON public.debt_records;
CREATE TRIGGER audit_event_debt_records AFTER INSERT OR UPDATE OR DELETE ON public.debt_records
  FOR EACH ROW EXECUTE FUNCTION public.capture_audit_event();
DROP TRIGGER IF EXISTS audit_event_debt_installments ON public.debt_installments;
CREATE TRIGGER audit_event_debt_installments AFTER INSERT OR UPDATE OR DELETE ON public.debt_installments
  FOR EACH ROW EXECUTE FUNCTION public.capture_audit_event();
DROP TRIGGER IF EXISTS audit_event_debt_payments ON public.debt_payments;
CREATE TRIGGER audit_event_debt_payments AFTER INSERT OR UPDATE OR DELETE ON public.debt_payments
  FOR EACH ROW EXECUTE FUNCTION public.capture_audit_event();
DROP TRIGGER IF EXISTS audit_event_credit_card_records ON public.credit_card_records;
CREATE TRIGGER audit_event_credit_card_records AFTER INSERT OR UPDATE OR DELETE ON public.credit_card_records
  FOR EACH ROW EXECUTE FUNCTION public.capture_audit_event();
DROP TRIGGER IF EXISTS audit_event_bank_accounts ON public.bank_accounts;
CREATE TRIGGER audit_event_bank_accounts AFTER INSERT OR UPDATE OR DELETE ON public.bank_accounts
  FOR EACH ROW EXECUTE FUNCTION public.capture_audit_event();
