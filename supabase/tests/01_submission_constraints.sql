-- T01.2 SQL verification (run after db reset as postgres / service role)
-- Usage:
--   Get-Content supabase/tests/00_test_helpers.sql,supabase/tests/01_submission_constraints.sql -Raw |
--     docker exec -i supabase_db_Elearning psql -U postgres -d postgres

\set ON_ERROR_STOP on

-- helpers inlined for single-file docker pipe compatibility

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
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      is_sso_user,
      is_anonymous
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      p_id,
      'authenticated',
      'authenticated',
      p_email,
      extensions.crypt('password123', extensions.gen_salt('bf')),
      timezone('utc', now()),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', split_part(p_email, '@', 1)),
      timezone('utc', now()),
      timezone('utc', now()),
      false,
      false
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;
END;
$$;

DO $$
DECLARE
  v_teacher UUID := '11111111-1111-1111-1111-111111111111';
  v_student UUID := '22222222-2222-2222-2222-222222222222';
  v_student2 UUID := '44444444-4444-4444-4444-444444444444';
  v_course UUID := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_assign UUID := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  v_sub_id UUID;
  v_ok BOOLEAN;
BEGIN
  PERFORM public.test_ensure_auth_user(v_teacher, 'teacher.demo@example.local');
  PERFORM public.test_ensure_auth_user(v_student, 'student.demo@example.local');
  PERFORM public.test_ensure_auth_user(v_student2, 'student2.demo@example.local');

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES
    (v_teacher, 'teacher.demo@example.local', 'Demo Teacher', 'teacher'),
    (v_student, 'student.demo@example.local', 'Demo Student', 'student'),
    (v_student2, 'student2.demo@example.local', 'Demo Student 2', 'student')
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        role = EXCLUDED.role;

  INSERT INTO public.courses (id, title, description, created_by)
  VALUES (v_course, 'Constraint Test Course', 'test', v_teacher)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.course_members (course_id, user_id, role)
  VALUES
    (v_course, v_teacher, 'teacher'),
    (v_course, v_student, 'student'),
    (v_course, v_student2, 'student')
  ON CONFLICT (course_id, user_id) DO NOTHING;

  INSERT INTO public.assignments (
    id, course_id, title, description_md, due_at, allow_late, max_score, is_published, created_by
  )
  VALUES (
    v_assign, v_course, 'Constraint Assignment', 'test',
    timezone('utc', now()) + INTERVAL '7 days', true, 10, true, v_teacher
  )
  ON CONFLICT (id) DO NOTHING;

  DELETE FROM public.submissions
  WHERE assignment_id = v_assign AND user_id = v_student2;

  -- POSITIVE: https
  INSERT INTO public.submissions (assignment_id, user_id, submission_url, note, status, is_late)
  VALUES (v_assign, v_student2, 'https://example.com/work', 'ok', 'submitted', false)
  RETURNING id INTO v_sub_id;

  -- POSITIVE: http
  UPDATE public.submissions
  SET submission_url = 'http://example.com/work'
  WHERE id = v_sub_id;

  -- POSITIVE: URL length 2048
  UPDATE public.submissions
  SET submission_url = 'https://example.com/' || repeat('a', 2048 - length('https://example.com/'))
  WHERE id = v_sub_id;

  -- POSITIVE: note length 500
  UPDATE public.submissions
  SET note = repeat('n', 500)
  WHERE id = v_sub_id;

  -- POSITIVE: null note
  UPDATE public.submissions
  SET note = NULL
  WHERE id = v_sub_id;

  -- POSITIVE: ON CONFLICT upsert
  INSERT INTO public.submissions (assignment_id, user_id, submission_url, note, status, is_late)
  VALUES (v_assign, v_student2, 'https://example.com/updated', 'upserted', 'submitted', false)
  ON CONFLICT (assignment_id, user_id) DO UPDATE
    SET submission_url = EXCLUDED.submission_url,
        note = EXCLUDED.note,
        submitted_at = timezone('utc', now()),
        status = 'submitted';

  SELECT submission_url = 'https://example.com/updated' INTO v_ok
  FROM public.submissions
  WHERE assignment_id = v_assign AND user_id = v_student2;

  IF NOT v_ok THEN
    RAISE EXCEPTION 'FAIL: upsert did not update submission_url';
  END IF;

  -- NEGATIVE: duplicate insert without conflict clause
  BEGIN
    INSERT INTO public.submissions (assignment_id, user_id, submission_url, status, is_late)
    VALUES (v_assign, v_student2, 'https://example.com/dup', 'submitted', false);
    RAISE EXCEPTION 'FAIL: duplicate insert should have been rejected';
  EXCEPTION
    WHEN unique_violation THEN
      RAISE NOTICE 'PASS: duplicate rejected';
  END;

  -- NEGATIVE: non-http scheme
  BEGIN
    UPDATE public.submissions SET submission_url = 'ftp://example.com/x' WHERE id = v_sub_id;
    RAISE EXCEPTION 'FAIL: ftp URL should be rejected';
  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS: non-http scheme rejected';
  END;

  -- NEGATIVE: blank / whitespace URL
  BEGIN
    UPDATE public.submissions SET submission_url = '   ' WHERE id = v_sub_id;
    RAISE EXCEPTION 'FAIL: blank URL should be rejected';
  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS: blank URL rejected';
  END;

  -- NEGATIVE: URL length 2049
  BEGIN
    UPDATE public.submissions
    SET submission_url = 'https://example.com/' || repeat('a', 2049 - length('https://example.com/'))
    WHERE id = v_sub_id;
    RAISE EXCEPTION 'FAIL: URL 2049 should be rejected';
  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS: URL length 2049 rejected';
  END;

  -- NEGATIVE: note length 501
  BEGIN
    UPDATE public.submissions SET note = repeat('n', 501) WHERE id = v_sub_id;
    RAISE EXCEPTION 'FAIL: note 501 should be rejected';
  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS: note length 501 rejected';
  END;

  DELETE FROM public.submissions WHERE id = v_sub_id;

  RAISE NOTICE 'T01.2 SQL verification COMPLETED successfully';
END $$;
