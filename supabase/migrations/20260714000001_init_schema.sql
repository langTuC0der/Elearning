-- =============================================================================
-- T01.1 – Greenfield init schema (E-Learning v1.2, link-only submissions)
-- =============================================================================
-- Goals:
--   * Minimal domain tables: profiles/roles, courses, course_members,
--     assignments, submissions, progress, notifications
--   * Submissions are link-only (submission_url + optional note)
--   * NO file_paths / content_text / Storage bucket for assignment submissions
--   * Reasonable idempotency (IF NOT EXISTS / exception guards)
--   * Synthetic seed only (no real personal data)
--
-- Notes:
--   * Timestamps: TIMESTAMPTZ stored as UTC (D-03)
--   * assignments.is_published chốt tên cột publish (D-06 / T00.2)
--   * Tighter UNIQUE/CHECK length/URL patterns: T01.2
--   * RLS policies: T01.3
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- Enums (idempotent)
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('student', 'teacher', 'admin');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.course_member_role AS ENUM ('student', 'teacher');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.submission_status AS ENUM ('submitted', 'graded', 'returned');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.progress_status AS ENUM ('not_started', 'in_progress', 'completed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.notification_type AS ENUM (
    'submission_received',
    'submission_graded',
    'submission_returned',
    'system'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- -----------------------------------------------------------------------------
-- Helper: updated_at trigger
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := timezone('utc', now());
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- profiles (app role; id aligns with auth.users when Auth is wired)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT,
  full_name TEXT NOT NULL DEFAULT '',
  role public.app_role NOT NULL DEFAULT 'student',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT profiles_email_format_chk CHECK (
    email IS NULL OR email ~* '^[^@]+@[^@]+\.[^@]+$'
  )
);

COMMENT ON TABLE public.profiles IS
  'User profile + app role. Prefer id = auth.users.id when Supabase Auth is linked.';
COMMENT ON COLUMN public.profiles.role IS 'App-level role: student | teacher | admin';

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Soft link to Auth when available (idempotent: add FK only if missing)
DO $$ BEGIN
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_id_auth_users_fkey
    FOREIGN KEY (id) REFERENCES auth.users (id) ON DELETE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_table THEN
    -- auth schema absent outside Supabase (e.g. plain Postgres CI): skip FK
    RAISE NOTICE 'auth.users not found; profiles_id_auth_users_fkey skipped';
  WHEN invalid_foreign_key THEN
    RAISE NOTICE 'Could not add profiles → auth.users FK; skipped';
END $$;

-- -----------------------------------------------------------------------------
-- courses
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT courses_title_not_blank_chk CHECK (length(trim(title)) > 0)
);

COMMENT ON TABLE public.courses IS 'Course container for assignments and memberships';

DROP TRIGGER IF EXISTS trg_courses_updated_at ON public.courses;
CREATE TRIGGER trg_courses_updated_at
  BEFORE UPDATE ON public.courses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- course_members
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.course_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  role public.course_member_role NOT NULL DEFAULT 'student',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT course_members_course_user_uidx UNIQUE (course_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_course_members_user_id
  ON public.course_members (user_id);

CREATE INDEX IF NOT EXISTS idx_course_members_course_id
  ON public.course_members (course_id);

COMMENT ON TABLE public.course_members IS
  'Enrollment / teaching membership within a course';

-- -----------------------------------------------------------------------------
-- assignments
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description_md TEXT,
  due_at TIMESTAMPTZ NOT NULL,
  allow_late BOOLEAN NOT NULL DEFAULT false,
  max_score NUMERIC(5, 2) NOT NULL DEFAULT 10
    CONSTRAINT assignments_max_score_nonneg_chk CHECK (max_score >= 0),
  -- D-06: publish flag (chốt tên is_published trong T01.1)
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT assignments_title_not_blank_chk CHECK (length(trim(title)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_assignments_course_id
  ON public.assignments (course_id);

CREATE INDEX IF NOT EXISTS idx_assignments_course_published
  ON public.assignments (course_id)
  WHERE is_published = true;

COMMENT ON TABLE public.assignments IS
  'Course assignment. Student visibility requires is_published = true (D-06).';
COMMENT ON COLUMN public.assignments.due_at IS 'Deadline UTC (TIMESTAMPTZ); UI input Asia/Ho_Chi_Minh (D-03)';
COMMENT ON COLUMN public.assignments.allow_late IS 'When false, reject submit after due_at (D-01)';
COMMENT ON COLUMN public.assignments.is_published IS 'Student may see/submit only when true (D-06)';

DROP TRIGGER IF EXISTS trg_assignments_updated_at ON public.assignments;
CREATE TRIGGER trg_assignments_updated_at
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- submissions (link-only — NO file_paths / content_text / storage paths)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  -- Link-only payload (v1.2)
  submission_url TEXT NOT NULL,
  note TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  score NUMERIC(5, 2),
  feedback_md TEXT,
  graded_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  graded_at TIMESTAMPTZ,
  status public.submission_status NOT NULL DEFAULT 'submitted',
  is_late BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  -- Basic checks (length/URL regex/UNIQUE assignment+user → T01.2 may tighten)
  CONSTRAINT submissions_score_nonneg_chk CHECK (score IS NULL OR score >= 0),
  CONSTRAINT submissions_url_not_blank_chk CHECK (length(trim(submission_url)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_submissions_assignment_id
  ON public.submissions (assignment_id);

CREATE INDEX IF NOT EXISTS idx_submissions_user_id
  ON public.submissions (user_id);

CREATE INDEX IF NOT EXISTS idx_submissions_status
  ON public.submissions (status);

COMMENT ON TABLE public.submissions IS
  'One official submission per (assignment, student) — enforced in T01.2 UNIQUE. Link-only: no file storage.';
COMMENT ON COLUMN public.submissions.submission_url IS
  'Required HTTP(S) link to student work; NOT a Storage path';
COMMENT ON COLUMN public.submissions.note IS 'Optional student note (max length enforced in T01.2 / Zod)';
COMMENT ON COLUMN public.submissions.is_late IS
  'True when submitted_at > assignments.due_at (D-01); set by app domain';
COMMENT ON COLUMN public.submissions.status IS 'submitted | graded | returned';

DROP TRIGGER IF EXISTS trg_submissions_updated_at ON public.submissions;
CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON public.submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- progress
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL REFERENCES public.assignments (id) ON DELETE CASCADE,
  status public.progress_status NOT NULL DEFAULT 'not_started',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT progress_user_assignment_uidx UNIQUE (user_id, assignment_id),
  CONSTRAINT progress_completed_at_chk CHECK (
    (status = 'completed' AND completed_at IS NOT NULL)
    OR (status <> 'completed')
  )
);

CREATE INDEX IF NOT EXISTS idx_progress_assignment_id
  ON public.progress (assignment_id);

COMMENT ON TABLE public.progress IS
  'Per-student assignment progress; mark completed after successful link submit (T02.4)';

DROP TRIGGER IF EXISTS trg_progress_updated_at ON public.progress;
CREATE TRIGGER trg_progress_updated_at
  BEFORE UPDATE ON public.progress
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- notifications
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  type public.notification_type NOT NULL DEFAULT 'system',
  title TEXT NOT NULL,
  body TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT notifications_title_not_blank_chk CHECK (length(trim(title)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id_created_at
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id)
  WHERE read_at IS NULL;

COMMENT ON TABLE public.notifications IS
  'In-app notifications (email optional / no-op per D-04). payload may include submission_url metadata.';

-- -----------------------------------------------------------------------------
-- Explicitly NO Storage bucket for assignment submissions (T01.4 / D-05)
-- -----------------------------------------------------------------------------
-- Intentionally omitted:
--   * storage.buckets for assignment-submissions
--   * columns file_paths[], content_text on public.submissions
-- Document-only uploads (DOCX/MD assignment materials, PPTX) may be added later
-- under separate buckets outside the submission flow.

-- -----------------------------------------------------------------------------
-- Synthetic seed (no real personal data) — idempotent via fixed UUIDs
-- -----------------------------------------------------------------------------
-- Profiles: fixed UUIDs; skip if auth.users FK is present and no matching auth row.
-- Strategy: insert profiles only when FK to auth.users is NOT present, OR when
-- matching auth.users rows already exist. For empty greenfield Supabase without
-- Auth users, seed uses profiles without violating FK by detecting constraint.

DO $$
DECLARE
  has_auth_fk BOOLEAN;
  v_teacher UUID := '11111111-1111-1111-1111-111111111111';
  v_student UUID := '22222222-2222-2222-2222-222222222222';
  v_admin   UUID := '33333333-3333-3333-3333-333333333333';
  v_course  UUID := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_assign  UUID := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_id_auth_users_fkey'
  ) INTO has_auth_fk;

  IF has_auth_fk THEN
    RAISE NOTICE 'profiles → auth.users FK present; skipping profile/member seed (create Auth users first or use local seed script).';
    -- Still seed a demo course if empty and a profile exists
    IF EXISTS (SELECT 1 FROM public.profiles LIMIT 1)
       AND NOT EXISTS (SELECT 1 FROM public.courses WHERE id = v_course) THEN
      INSERT INTO public.courses (id, title, description, created_by)
      SELECT
        v_course,
        'Demo Course (synthetic)',
        'Seed course for local development — not production data.',
        p.id
      FROM public.profiles p
      WHERE p.role IN ('teacher', 'admin')
      ORDER BY p.created_at
      LIMIT 1;
    END IF;
    RETURN;
  END IF;

  -- No auth FK: full synthetic seed for plain Postgres / early local
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES
    (v_teacher, 'teacher.demo@example.local', 'Demo Teacher', 'teacher'),
    (v_student, 'student.demo@example.local', 'Demo Student', 'student'),
    (v_admin,   'admin.demo@example.local',   'Demo Admin',   'admin')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.courses (id, title, description, created_by)
  VALUES (
    v_course,
    'Demo Course (synthetic)',
    'Seed course for local development — not production data.',
    v_teacher
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.course_members (course_id, user_id, role)
  VALUES
    (v_course, v_teacher, 'teacher'),
    (v_course, v_student, 'student')
  ON CONFLICT (course_id, user_id) DO NOTHING;

  INSERT INTO public.assignments (
    id, course_id, title, description_md, due_at, allow_late, max_score, is_published, created_by
  )
  VALUES (
    v_assign,
    v_course,
    'Demo Assignment — submit via link',
    'Paste a public HTTPS link to your work (GitHub, Replit, Drive, …).',
    timezone('utc', now()) + INTERVAL '7 days',
    true,
    10,
    true,
    v_teacher
  )
  ON CONFLICT (id) DO NOTHING;

  -- Example link-only submission (synthetic URL, not a real person repo)
  -- Idempotent without T01.2 UNIQUE(assignment_id, user_id)
  INSERT INTO public.submissions (
    assignment_id, user_id, submission_url, note, status, is_late
  )
  SELECT
    v_assign,
    v_student,
    'https://example.com/demo-submission',
    'Synthetic seed submission',
    'submitted',
    false
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.submissions s
    WHERE s.assignment_id = v_assign
      AND s.user_id = v_student
  );

  INSERT INTO public.progress (user_id, assignment_id, status, completed_at)
  VALUES (
    v_student,
    v_assign,
    'completed',
    timezone('utc', now())
  )
  ON CONFLICT (user_id, assignment_id) DO NOTHING;

  INSERT INTO public.notifications (user_id, type, title, body, payload)
  SELECT
    v_teacher,
    'submission_received',
    'Demo: new link submission',
    'A synthetic student submitted a link for Demo Assignment.',
    jsonb_build_object(
      'assignment_id', v_assign,
      'student_id', v_student,
      'submission_url', 'https://example.com/demo-submission'
    )
  WHERE NOT EXISTS (
    SELECT 1 FROM public.notifications
    WHERE user_id = v_teacher
      AND type = 'submission_received'
      AND title = 'Demo: new link submission'
  );
END $$;
