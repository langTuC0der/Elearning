-- =============================================================================
-- T01.2 – Submission constraints, indexes, and integrity preflight
-- =============================================================================
-- Enforces at PostgreSQL boundary:
--   * UNIQUE (assignment_id, user_id) — one official submission per pair
--   * submission_url: non-blank, http(s) scheme after trim, max 2048 chars
--   * note: NULL or length ≤ 500
-- Preflight: fail clearly if existing rows violate rules (non-destructive).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Preflight: refuse migration if data would be silently lost or rewritten
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  dup_count INTEGER;
  bad_url_count INTEGER;
  bad_note_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO dup_count
  FROM (
    SELECT assignment_id, user_id
    FROM public.submissions
    GROUP BY assignment_id, user_id
    HAVING COUNT(*) > 1
  ) d;

  IF dup_count > 0 THEN
    RAISE EXCEPTION
      'T01.2 preflight failed: % duplicate (assignment_id, user_id) group(s) in public.submissions. Resolve duplicates before applying UNIQUE constraint. No rows were deleted.',
      dup_count;
  END IF;

  SELECT COUNT(*) INTO bad_url_count
  FROM public.submissions s
  WHERE length(s.submission_url) > 2048
     OR length(trim(s.submission_url)) = 0
     OR trim(s.submission_url) !~* '^https?://';

  IF bad_url_count > 0 THEN
    RAISE EXCEPTION
      'T01.2 preflight failed: % submission row(s) have invalid submission_url (blank, non-http(s), or >2048 chars). Fix data before migration. No rows were deleted.',
      bad_url_count;
  END IF;

  SELECT COUNT(*) INTO bad_note_count
  FROM public.submissions s
  WHERE s.note IS NOT NULL AND length(s.note) > 500;

  IF bad_note_count > 0 THEN
    RAISE EXCEPTION
      'T01.2 preflight failed: % submission row(s) have note longer than 500 characters. Fix data before migration. No rows were deleted.',
      bad_note_count;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- UNIQUE (assignment_id, user_id) — enables ON CONFLICT upsert
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  ALTER TABLE public.submissions
    ADD CONSTRAINT submissions_assignment_user_uidx
    UNIQUE (assignment_id, user_id);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- -----------------------------------------------------------------------------
-- Drop loose blank-only check; replace with full URL/length contract
-- -----------------------------------------------------------------------------
ALTER TABLE public.submissions
  DROP CONSTRAINT IF EXISTS submissions_url_not_blank_chk;

ALTER TABLE public.submissions
  DROP CONSTRAINT IF EXISTS submissions_url_http_chk;

ALTER TABLE public.submissions
  DROP CONSTRAINT IF EXISTS submissions_url_length_chk;

ALTER TABLE public.submissions
  DROP CONSTRAINT IF EXISTS submissions_note_length_chk;

-- Scheme + non-blank after trim (anchors avoid partial matches)
ALTER TABLE public.submissions
  ADD CONSTRAINT submissions_url_http_chk
  CHECK (trim(submission_url) ~* '^https?://');

-- Character length of stored value (SRS: max 2048)
ALTER TABLE public.submissions
  ADD CONSTRAINT submissions_url_length_chk
  CHECK (char_length(submission_url) <= 2048);

-- Optional note max 500 characters
ALTER TABLE public.submissions
  ADD CONSTRAINT submissions_note_length_chk
  CHECK (note IS NULL OR char_length(note) <= 500);

COMMENT ON CONSTRAINT submissions_assignment_user_uidx ON public.submissions IS
  'T01.2: exactly one official submission per assignment/student; ON CONFLICT target';
COMMENT ON CONSTRAINT submissions_url_http_chk ON public.submissions IS
  'T01.2: trimmed URL must start with http:// or https://';
COMMENT ON CONSTRAINT submissions_url_length_chk ON public.submissions IS
  'T01.2: submission_url max 2048 characters';
COMMENT ON CONSTRAINT submissions_note_length_chk ON public.submissions IS
  'T01.2: note max 500 characters when present';

-- -----------------------------------------------------------------------------
-- Supporting indexes (justified access paths)
-- -----------------------------------------------------------------------------
-- Teacher lists submissions for an assignment filtered by status
CREATE INDEX IF NOT EXISTS idx_submissions_assignment_status
  ON public.submissions (assignment_id, status);

-- Student looks up own submissions by time
CREATE INDEX IF NOT EXISTS idx_submissions_user_submitted_at
  ON public.submissions (user_id, submitted_at DESC);

-- Late flag filtering on teacher dashboards
CREATE INDEX IF NOT EXISTS idx_submissions_assignment_late
  ON public.submissions (assignment_id)
  WHERE is_late = true;
