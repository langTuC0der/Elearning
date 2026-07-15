-- =============================================================================
-- T01.3 – Row Level Security and authorization helpers
-- =============================================================================
-- Least privilege for anonymous / student / teacher / admin.
-- Business deadline rules stay in app domain (D-01); RLS owns ownership & visibility.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helpers (SECURITY DEFINER, fixed search_path)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_course_member(p_course_id uuid, p_roles public.course_member_role[] DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.course_members cm
    WHERE cm.course_id = p_course_id
      AND cm.user_id = auth.uid()
      AND (p_roles IS NULL OR cm.role = ANY (p_roles))
  );
$$;

CREATE OR REPLACE FUNCTION public.is_course_teacher(p_course_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin()
    OR public.is_course_member(p_course_id, ARRAY['teacher']::public.course_member_role[]);
$$;

CREATE OR REPLACE FUNCTION public.is_course_student(p_course_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_course_member(p_course_id, ARRAY['student']::public.course_member_role[]);
$$;

CREATE OR REPLACE FUNCTION public.assignment_course_id(p_assignment_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT course_id FROM public.assignments WHERE id = p_assignment_id;
$$;

-- Block students from writing grading columns or updating locked graded rows
CREATE OR REPLACE FUNCTION public.submissions_student_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.app_role;
BEGIN
  SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();

  -- Service role / no JWT: skip (server admin paths)
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF v_role = 'admin' OR public.is_course_teacher(public.assignment_course_id(NEW.assignment_id)) THEN
    RETURN NEW;
  END IF;

  -- Student path
  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'submissions: students may only insert their own rows'
        USING ERRCODE = '42501';
    END IF;
    IF NEW.score IS NOT NULL
       OR NEW.feedback_md IS NOT NULL
       OR NEW.graded_by IS NOT NULL
       OR NEW.graded_at IS NOT NULL
       OR NEW.status IS DISTINCT FROM 'submitted' THEN
      RAISE EXCEPTION 'submissions: students cannot set grading fields on insert'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.user_id IS DISTINCT FROM auth.uid() OR NEW.user_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'submissions: students may only update their own rows'
        USING ERRCODE = '42501';
    END IF;
    IF OLD.status = 'graded' THEN
      RAISE EXCEPTION 'submissions: graded submissions are locked for students'
        USING ERRCODE = '42501';
    END IF;
    IF OLD.status NOT IN ('submitted', 'returned') THEN
      RAISE EXCEPTION 'submissions: invalid status for student update'
        USING ERRCODE = '42501';
    END IF;
    -- Only allow student payload fields; force status to submitted on resubmit
    IF NEW.score IS DISTINCT FROM OLD.score
       OR NEW.feedback_md IS DISTINCT FROM OLD.feedback_md
       OR NEW.graded_by IS DISTINCT FROM OLD.graded_by
       OR NEW.graded_at IS DISTINCT FROM OLD.graded_at THEN
      RAISE EXCEPTION 'submissions: students cannot modify grading fields'
        USING ERRCODE = '42501';
    END IF;
    IF NEW.assignment_id IS DISTINCT FROM OLD.assignment_id THEN
      RAISE EXCEPTION 'submissions: cannot move submission to another assignment'
        USING ERRCODE = '42501';
    END IF;
    NEW.status := 'submitted';
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_submissions_student_guard ON public.submissions;
CREATE TRIGGER trg_submissions_student_guard
  BEFORE INSERT OR UPDATE ON public.submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.submissions_student_guard();

-- -----------------------------------------------------------------------------
-- Enable RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Force RLS for table owners too (except superuser/service_role bypass)
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.courses FORCE ROW LEVEL SECURITY;
ALTER TABLE public.course_members FORCE ROW LEVEL SECURITY;
ALTER TABLE public.assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE public.submissions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.progress FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.course_members me
      JOIN public.course_members them ON them.course_id = me.course_id
      WHERE me.user_id = auth.uid()
        AND them.user_id = profiles.id
    )
  );

DROP POLICY IF EXISTS profiles_update_self ON public.profiles;
CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (id = auth.uid() AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()))
  );

DROP POLICY IF EXISTS profiles_admin_insert ON public.profiles;
CREATE POLICY profiles_admin_insert ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR id = auth.uid());

DROP POLICY IF EXISTS profiles_admin_delete ON public.profiles;
CREATE POLICY profiles_admin_delete ON public.profiles
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- courses
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS courses_select ON public.courses;
CREATE POLICY courses_select ON public.courses
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR public.is_course_member(id)
  );

DROP POLICY IF EXISTS courses_insert ON public.courses;
CREATE POLICY courses_insert ON public.courses
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('teacher', 'admin')
  );

DROP POLICY IF EXISTS courses_update ON public.courses;
CREATE POLICY courses_update ON public.courses
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR public.is_course_teacher(id))
  WITH CHECK (public.is_admin() OR public.is_course_teacher(id));

DROP POLICY IF EXISTS courses_delete ON public.courses;
CREATE POLICY courses_delete ON public.courses
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- course_members
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS course_members_select ON public.course_members;
CREATE POLICY course_members_select ON public.course_members
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR public.is_course_member(course_id)
  );

DROP POLICY IF EXISTS course_members_insert ON public.course_members;
CREATE POLICY course_members_insert ON public.course_members
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.is_course_teacher(course_id));

DROP POLICY IF EXISTS course_members_update ON public.course_members;
CREATE POLICY course_members_update ON public.course_members
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR public.is_course_teacher(course_id))
  WITH CHECK (public.is_admin() OR public.is_course_teacher(course_id));

DROP POLICY IF EXISTS course_members_delete ON public.course_members;
CREATE POLICY course_members_delete ON public.course_members
  FOR DELETE TO authenticated
  USING (public.is_admin() OR public.is_course_teacher(course_id));

-- -----------------------------------------------------------------------------
-- assignments
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS assignments_select ON public.assignments;
CREATE POLICY assignments_select ON public.assignments
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR public.is_course_teacher(course_id)
    OR (
      public.is_course_student(course_id)
      AND is_published = true
    )
  );

DROP POLICY IF EXISTS assignments_insert ON public.assignments;
CREATE POLICY assignments_insert ON public.assignments
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.is_course_teacher(course_id));

DROP POLICY IF EXISTS assignments_update ON public.assignments;
CREATE POLICY assignments_update ON public.assignments
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR public.is_course_teacher(course_id))
  WITH CHECK (public.is_admin() OR public.is_course_teacher(course_id));

DROP POLICY IF EXISTS assignments_delete ON public.assignments;
CREATE POLICY assignments_delete ON public.assignments
  FOR DELETE TO authenticated
  USING (public.is_admin() OR public.is_course_teacher(course_id));

-- -----------------------------------------------------------------------------
-- submissions
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS submissions_select ON public.submissions;
CREATE POLICY submissions_select ON public.submissions
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR public.is_course_teacher(public.assignment_course_id(assignment_id))
  );

DROP POLICY IF EXISTS submissions_insert ON public.submissions;
CREATE POLICY submissions_insert ON public.submissions
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (
      user_id = auth.uid()
      AND public.is_course_student(public.assignment_course_id(assignment_id))
      AND EXISTS (
        SELECT 1 FROM public.assignments a
        WHERE a.id = assignment_id AND a.is_published = true
      )
    )
  );

DROP POLICY IF EXISTS submissions_update ON public.submissions;
CREATE POLICY submissions_update ON public.submissions
  FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR public.is_course_teacher(public.assignment_course_id(assignment_id))
    OR (
      user_id = auth.uid()
      AND status IN ('submitted', 'returned')
    )
  )
  WITH CHECK (
    public.is_admin()
    OR public.is_course_teacher(public.assignment_course_id(assignment_id))
    OR (
      user_id = auth.uid()
      AND public.is_course_student(public.assignment_course_id(assignment_id))
    )
  );

DROP POLICY IF EXISTS submissions_delete ON public.submissions;
CREATE POLICY submissions_delete ON public.submissions
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- progress
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS progress_select ON public.progress;
CREATE POLICY progress_select ON public.progress
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR public.is_course_teacher(public.assignment_course_id(assignment_id))
  );

DROP POLICY IF EXISTS progress_insert ON public.progress;
CREATE POLICY progress_insert ON public.progress
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR user_id = auth.uid()
  );

DROP POLICY IF EXISTS progress_update ON public.progress;
CREATE POLICY progress_update ON public.progress
  FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR public.is_course_teacher(public.assignment_course_id(assignment_id))
  )
  WITH CHECK (
    public.is_admin()
    OR user_id = auth.uid()
    OR public.is_course_teacher(public.assignment_course_id(assignment_id))
  );

DROP POLICY IF EXISTS progress_delete ON public.progress;
CREATE POLICY progress_delete ON public.progress
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- notifications
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated
  USING (public.is_admin() OR user_id = auth.uid());

DROP POLICY IF EXISTS notifications_insert ON public.notifications;
CREATE POLICY notifications_insert ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR user_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.course_members me
      JOIN public.course_members them ON them.course_id = me.course_id
      WHERE me.user_id = auth.uid()
        AND me.role = 'teacher'
        AND them.user_id = notifications.user_id
    )
  );

DROP POLICY IF EXISTS notifications_update ON public.notifications;
CREATE POLICY notifications_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR user_id = auth.uid())
  WITH CHECK (public.is_admin() OR user_id = auth.uid());

DROP POLICY IF EXISTS notifications_delete ON public.notifications;
CREATE POLICY notifications_delete ON public.notifications
  FOR DELETE TO authenticated
  USING (public.is_admin() OR user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_app_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_course_member(uuid, public.course_member_role[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_course_teacher(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_course_student(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assignment_course_id(uuid) TO authenticated;
