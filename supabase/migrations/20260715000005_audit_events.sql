-- S2.5 – Minimal audit events for submit / grade / return

DO $$ BEGIN
  CREATE TYPE public.audit_action AS ENUM (
    'submission_upsert',
    'submission_grade',
    'submission_return'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  action public.audit_action NOT NULL,
  entity_type TEXT NOT NULL DEFAULT 'submission',
  entity_id UUID,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_audit_events_created_at
  ON public.audit_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_events_actor
  ON public.audit_events (actor_id, created_at DESC);

COMMENT ON TABLE public.audit_events IS
  'Lightweight audit trail for privileged/student submission actions (S2.5)';

ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_events_select ON public.audit_events;
CREATE POLICY audit_events_select ON public.audit_events
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR actor_id = auth.uid()
  );

DROP POLICY IF EXISTS audit_events_insert ON public.audit_events;
CREATE POLICY audit_events_insert ON public.audit_events
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR actor_id = auth.uid()
  );

GRANT SELECT, INSERT ON public.audit_events TO authenticated;
