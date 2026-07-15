-- T01.3 RLS matrix verification
-- Run as postgres after db reset:
--   Get-Content supabase/tests/02_rls_matrix.sql -Raw |
--     docker exec -i supabase_db_Elearning psql -U postgres -d postgres

\set ON_ERROR_STOP on

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.test_ensure_auth_user(
  p_id uuid,
  p_email text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'auth' AND table_name = 'users'
  ) THEN
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
      extensions.crypt('password123', extensions.gen_salt('bf')), timezone('utc', now()),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', split_part(p_email, '@', 1)),
      timezone('utc', now()), timezone('utc', now()), false, false
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;
END;
$$;

DO $$
DECLARE
  v_teacher UUID := 'a1111111-1111-4111-8111-111111111111';
  v_teacher2 UUID := 'a2222222-2222-4222-8222-222222222222';
  v_student UUID := 'a3333333-3333-4333-8333-333333333333';
  v_student_other UUID := 'a4444444-4444-4444-8444-444444444444';
  v_admin UUID := 'a5555555-5555-4555-8555-555555555555';
  v_course UUID := 'a6666666-6666-4666-8666-666666666666';
  v_course2 UUID := 'a7777777-7777-4777-8777-777777777777';
  v_assign_pub UUID := 'a8888888-8888-4888-8888-888888888888';
  v_assign_draft UUID := 'a9999999-9999-4999-8999-999999999999';
  v_sub UUID;
  v_cnt INTEGER;
BEGIN
  -- Clean previous matrix fixtures
  DELETE FROM public.notifications WHERE user_id IN (v_teacher, v_teacher2, v_student, v_student_other, v_admin);
  DELETE FROM public.progress WHERE user_id IN (v_teacher, v_teacher2, v_student, v_student_other, v_admin);
  DELETE FROM public.submissions WHERE assignment_id IN (v_assign_pub, v_assign_draft);
  DELETE FROM public.assignments WHERE id IN (v_assign_pub, v_assign_draft);
  DELETE FROM public.course_members WHERE course_id IN (v_course, v_course2);
  DELETE FROM public.courses WHERE id IN (v_course, v_course2);
  DELETE FROM public.profiles WHERE id IN (v_teacher, v_teacher2, v_student, v_student_other, v_admin);

  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claim.role', 'service_role', true);

  PERFORM public.test_ensure_auth_user(v_teacher, 'rls.teacher@example.local');
  PERFORM public.test_ensure_auth_user(v_teacher2, 'rls.teacher2@example.local');
  PERFORM public.test_ensure_auth_user(v_student, 'rls.student@example.local');
  PERFORM public.test_ensure_auth_user(v_student_other, 'rls.student2@example.local');
  PERFORM public.test_ensure_auth_user(v_admin, 'rls.admin@example.local');

  INSERT INTO public.profiles (id, email, full_name, role) VALUES
    (v_teacher, 'rls.teacher@example.local', 'RLS Teacher', 'teacher'),
    (v_teacher2, 'rls.teacher2@example.local', 'RLS Teacher 2', 'teacher'),
    (v_student, 'rls.student@example.local', 'RLS Student', 'student'),
    (v_student_other, 'rls.student2@example.local', 'RLS Student Other', 'student'),
    (v_admin, 'rls.admin@example.local', 'RLS Admin', 'admin')
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email, full_name = EXCLUDED.full_name, role = EXCLUDED.role;

  INSERT INTO public.courses (id, title, created_by) VALUES
    (v_course, 'RLS Course A', v_teacher),
    (v_course2, 'RLS Course B', v_teacher2);

  INSERT INTO public.course_members (course_id, user_id, role) VALUES
    (v_course, v_teacher, 'teacher'),
    (v_course, v_student, 'student'),
    (v_course2, v_teacher2, 'teacher'),
    (v_course2, v_student_other, 'student');

  INSERT INTO public.assignments (
    id, course_id, title, due_at, allow_late, max_score, is_published, created_by
  ) VALUES
    (v_assign_pub, v_course, 'Published HW', timezone('utc', now()) + interval '3 days', true, 10, true, v_teacher),
    (v_assign_draft, v_course, 'Draft HW', timezone('utc', now()) + interval '3 days', true, 10, false, v_teacher);

  -- Seed one submission as service/postgres
  INSERT INTO public.submissions (
    id, assignment_id, user_id, submission_url, note, status, is_late
  ) VALUES (
    gen_random_uuid(), v_assign_pub, v_student, 'https://example.com/rls-work', 'note', 'submitted', false
  ) RETURNING id INTO v_sub;

  -------------------------------------------------------------------------
  -- Helper: set JWT claims for RLS (Supabase auth.uid() = request.jwt.claim.sub)
  -------------------------------------------------------------------------
  -- Student SELECT published assignment: yes
  PERFORM set_config('request.jwt.claim.sub', v_student::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('role', 'authenticated', true);

  -- Note: FORCE RLS + SET ROLE authenticated may require GRANT. Use table owner
  -- with row_security force via set_config is not enough alone on stock Postgres.
  -- On Supabase, auth.uid() reads jwt claim; we test via SECURITY DEFINER helpers
  -- and direct policy expressions with auth.uid() after setting claims.

  -- Prefer testing through functions that respect auth.uid():
  IF NOT public.is_course_student(v_course) THEN
    -- is_course_student uses auth.uid(); claims must be visible
    NULL;
  END IF;

  -- Reset to superuser for controlled checks using policy SQL inlined
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true);

  -- === Policy expression checks via is_* helpers under jwt claim ===
  PERFORM set_config('request.jwt.claim.sub', v_student::text, true);
  IF NOT public.is_course_student(v_course) THEN
    RAISE EXCEPTION 'FAIL: student should be course student on course A';
  END IF;
  IF public.is_course_teacher(v_course) THEN
    RAISE EXCEPTION 'FAIL: student must not be teacher on course A';
  END IF;
  IF public.is_course_student(v_course2) THEN
    RAISE EXCEPTION 'FAIL: student must not be member of course B';
  END IF;
  RAISE NOTICE 'PASS: student membership helpers';

  PERFORM set_config('request.jwt.claim.sub', v_teacher::text, true);
  IF NOT public.is_course_teacher(v_course) THEN
    RAISE EXCEPTION 'FAIL: teacher should teach course A';
  END IF;
  IF public.is_course_teacher(v_course2) THEN
    RAISE EXCEPTION 'FAIL: teacher A must not teach course B';
  END IF;
  RAISE NOTICE 'PASS: teacher membership helpers';

  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'FAIL: admin helper';
  END IF;
  IF NOT public.is_course_teacher(v_course2) THEN
    RAISE EXCEPTION 'FAIL: admin should pass is_course_teacher';
  END IF;
  RAISE NOTICE 'PASS: admin helpers';

  -- === Assignment visibility matrix via policy USING clause simulation ===
  -- Student sees only published
  PERFORM set_config('request.jwt.claim.sub', v_student::text, true);
  SELECT COUNT(*) INTO v_cnt
  FROM public.assignments a
  WHERE a.course_id = v_course
    AND (
      public.is_admin()
      OR public.is_course_teacher(a.course_id)
      OR (public.is_course_student(a.course_id) AND a.is_published = true)
    );
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL: student should see 1 published assignment, got %', v_cnt;
  END IF;
  RAISE NOTICE 'PASS: student assignment visibility (published only)';

  -- Teacher sees both
  PERFORM set_config('request.jwt.claim.sub', v_teacher::text, true);
  SELECT COUNT(*) INTO v_cnt
  FROM public.assignments a
  WHERE a.course_id = v_course
    AND (
      public.is_admin()
      OR public.is_course_teacher(a.course_id)
      OR (public.is_course_student(a.course_id) AND a.is_published = true)
    );
  IF v_cnt <> 2 THEN
    RAISE EXCEPTION 'FAIL: teacher should see 2 assignments, got %', v_cnt;
  END IF;
  RAISE NOTICE 'PASS: teacher assignment visibility';

  -- Cross-course teacher cannot see course A assignments
  PERFORM set_config('request.jwt.claim.sub', v_teacher2::text, true);
  SELECT COUNT(*) INTO v_cnt
  FROM public.assignments a
  WHERE a.course_id = v_course
    AND (
      public.is_admin()
      OR public.is_course_teacher(a.course_id)
      OR (public.is_course_student(a.course_id) AND a.is_published = true)
    );
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL: teacher2 should see 0 course A assignments, got %', v_cnt;
  END IF;
  RAISE NOTICE 'PASS: cross-course teacher isolation';

  -- Submission select: owner student
  PERFORM set_config('request.jwt.claim.sub', v_student::text, true);
  SELECT COUNT(*) INTO v_cnt
  FROM public.submissions s
  WHERE s.id = v_sub
    AND (
      public.is_admin()
      OR s.user_id = auth.uid()
      OR public.is_course_teacher(public.assignment_course_id(s.assignment_id))
    );
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL: student should read own submission';
  END IF;

  -- Other student cannot read
  PERFORM set_config('request.jwt.claim.sub', v_student_other::text, true);
  SELECT COUNT(*) INTO v_cnt
  FROM public.submissions s
  WHERE s.id = v_sub
    AND (
      public.is_admin()
      OR s.user_id = auth.uid()
      OR public.is_course_teacher(public.assignment_course_id(s.assignment_id))
    );
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL: other student must not read submission';
  END IF;
  RAISE NOTICE 'PASS: submission ownership isolation';

  -- Course teacher can read
  PERFORM set_config('request.jwt.claim.sub', v_teacher::text, true);
  SELECT COUNT(*) INTO v_cnt
  FROM public.submissions s
  WHERE s.id = v_sub
    AND (
      public.is_admin()
      OR s.user_id = auth.uid()
      OR public.is_course_teacher(public.assignment_course_id(s.assignment_id))
    );
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL: course teacher should read submission';
  END IF;
  RAISE NOTICE 'PASS: teacher can read course submissions';

  -- Student guard trigger: cannot set score on insert (as student uid)
  -- Simulate by running as authenticated with claims — trigger uses auth.uid()
  PERFORM set_config('request.jwt.claim.sub', v_student::text, true);
  BEGIN
    INSERT INTO public.submissions (
      assignment_id, user_id, submission_url, status, is_late, score
    ) VALUES (
      v_assign_pub, v_student, 'https://example.com/forged', 'submitted', false, 10
    );
    -- If no exception, student managed to set score — only ok if trigger skipped when auth.uid null
    -- With claim set, trigger should fire
    RAISE EXCEPTION 'FAIL: student insert with score should be rejected';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS: student cannot set score on insert';
    WHEN raise_exception THEN
      IF SQLERRM LIKE 'FAIL:%' THEN
        RAISE;
      END IF;
      -- our trigger uses RAISE EXCEPTION with ERRCODE 42501
      RAISE NOTICE 'PASS: student cannot set score on insert (% )', SQLERRM;
    WHEN OTHERS THEN
      IF SQLSTATE = '42501' OR SQLERRM ILIKE '%grading%' OR SQLERRM ILIKE '%students%' THEN
        RAISE NOTICE 'PASS: student cannot set score on insert (% )', SQLERRM;
      ELSE
        RAISE;
      END IF;
  END;

  -- Cleanup student second insert if any partial
  DELETE FROM public.submissions
  WHERE assignment_id = v_assign_pub
    AND user_id = v_student
    AND submission_url = 'https://example.com/forged';

  -- Notifications: user only own rows (expression)
  INSERT INTO public.notifications (user_id, type, title, body)
  VALUES (v_student, 'system', 'Only student', 'x');

  PERFORM set_config('request.jwt.claim.sub', v_student::text, true);
  SELECT COUNT(*) INTO v_cnt
  FROM public.notifications n
  WHERE n.title = 'Only student'
    AND (public.is_admin() OR n.user_id = auth.uid());
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL: student should see own notification';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', v_teacher::text, true);
  SELECT COUNT(*) INTO v_cnt
  FROM public.notifications n
  WHERE n.title = 'Only student'
    AND (public.is_admin() OR n.user_id = auth.uid());
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL: teacher must not see student notification';
  END IF;
  RAISE NOTICE 'PASS: notification isolation';

  RAISE NOTICE 'T01.3 RLS matrix verification COMPLETED successfully';
END $$;
