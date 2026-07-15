-- Allow enrolled students to create in-app notifications for course teachers
-- (submit flow). Teachers may still notify students in the same course.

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
        AND them.user_id = notifications.user_id
        AND (
          me.role = 'teacher'
          OR (me.role = 'student' AND them.role = 'teacher')
        )
    )
  );
