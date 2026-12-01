BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

ALTER TABLE public.audit_events
  ADD COLUMN IF NOT EXISTS prev_hash text,
  ADD COLUMN IF NOT EXISTS payload_hash text;

WITH RECURSIVE ordered AS (
  SELECT id, team_id, actor_id, table_name, record_id, operation, profile_id, occurred_at,
    row_number() OVER (PARTITION BY team_id ORDER BY occurred_at, id) AS sequence_no
  FROM public.audit_events
), chained(team_id, id, sequence_no, prev_hash, payload_hash) AS (
  SELECT team_id, id, sequence_no, 'GENESIS',
    encode(extensions.digest(convert_to(jsonb_build_object(
      'id', id, 'actor_id', actor_id, 'table_name', table_name, 'record_id', record_id,
      'operation', operation, 'profile_id', profile_id, 'occurred_at', occurred_at,
      'prev_hash', 'GENESIS'
    )::text, 'UTF8'), 'sha256'), 'hex')
  FROM ordered WHERE sequence_no = 1
  UNION ALL
  SELECT o.team_id, o.id, o.sequence_no, c.payload_hash,
    encode(extensions.digest(convert_to(jsonb_build_object(
      'id', o.id, 'actor_id', o.actor_id, 'table_name', o.table_name, 'record_id', o.record_id,
      'operation', o.operation, 'profile_id', o.profile_id, 'occurred_at', o.occurred_at,
      'prev_hash', c.payload_hash
    )::text, 'UTF8'), 'sha256'), 'hex')
  FROM ordered o JOIN chained c ON c.team_id = o.team_id AND o.sequence_no = c.sequence_no + 1
)
UPDATE public.audit_events AS event
SET prev_hash = chained.prev_hash, payload_hash = chained.payload_hash
FROM chained WHERE event.id = chained.id AND event.payload_hash IS NULL;

CREATE TABLE IF NOT EXISTS public.audit_event_heads (
  team_id uuid PRIMARY KEY,
  last_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_event_heads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_event_heads FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.audit_event_heads FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO public.audit_event_heads(team_id, last_hash)
SELECT DISTINCT ON (team_id) team_id, payload_hash
FROM public.audit_events
ORDER BY team_id, occurred_at DESC, id DESC
ON CONFLICT (team_id) DO NOTHING;

ALTER TABLE public.audit_events
  ALTER COLUMN prev_hash SET NOT NULL,
  ALTER COLUMN payload_hash SET NOT NULL;

CREATE OR REPLACE FUNCTION public.chain_audit_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  previous_hash text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.team_id::text, 0));
  INSERT INTO public.audit_event_heads(team_id, last_hash)
  VALUES (NEW.team_id, 'GENESIS') ON CONFLICT (team_id) DO NOTHING;
  SELECT last_hash INTO previous_hash FROM public.audit_event_heads
  WHERE team_id = NEW.team_id FOR UPDATE;
  NEW.prev_hash := coalesce(previous_hash, 'GENESIS');
  NEW.payload_hash := encode(extensions.digest(convert_to(jsonb_build_object(
    'id', NEW.id, 'actor_id', NEW.actor_id, 'table_name', NEW.table_name,
    'record_id', NEW.record_id, 'operation', NEW.operation, 'profile_id', NEW.profile_id,
    'occurred_at', NEW.occurred_at, 'prev_hash', NEW.prev_hash
  )::text, 'UTF8'), 'sha256'), 'hex');
  UPDATE public.audit_event_heads
  SET last_hash = NEW.payload_hash, updated_at = now()
  WHERE team_id = NEW.team_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.chain_audit_event() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS chain_audit_event ON public.audit_events;
CREATE TRIGGER chain_audit_event
  BEFORE INSERT ON public.audit_events
  FOR EACH ROW EXECUTE FUNCTION public.chain_audit_event();

REVOKE UPDATE, DELETE, TRUNCATE ON public.audit_events FROM PUBLIC, anon, authenticated;

COMMIT;
