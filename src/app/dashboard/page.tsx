import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Badge, Card, EmptyState } from "@/components/ui";
import { requireSession } from "@/lib/auth/session";
import { formatDateTimeIct } from "@/lib/domain/rules";
import { one } from "@/lib/supabase/relations";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const session = await requireSession();
  const supabase = await createClient();

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", session.userId)
    .is("read_at", null);

  const { data: memberships } = await supabase
    .from("course_members")
    .select("role, courses(id, title, description)")
    .eq("user_id", session.userId);

  const role = session.profile?.role ?? "student";

  type TeacherAssignmentRow = {
    id: string;
    title: string;
    due_at: string;
    courseTitle: string | null;
  };

  let teacherAssignments: TeacherAssignmentRow[] = [];

  if (role === "teacher" || role === "admin") {
    const { data } = await supabase
      .from("assignments")
      .select("id, title, due_at, courses(title)")
      .order("due_at", { ascending: true })
      .limit(10);
    teacherAssignments = (data ?? []).map(
      (row: {
        id: string;
        title: string;
        due_at: string;
        courses: { title: string } | { title: string }[] | null;
      }) => ({
        id: row.id,
        title: row.title,
        due_at: row.due_at,
        courseTitle: one(row.courses)?.title ?? null,
      }),
    );
  }

  const { data: studentAssignments } = await supabase
    .from("assignments")
    .select("id, title, due_at, is_published, courses(title)")
    .eq("is_published", true)
    .order("due_at", { ascending: true })
    .limit(10);

  return (
    <AppShell
      profile={session.profile}
      email={session.email}
      unreadCount={unreadCount ?? 0}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tổng quan</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Xin chào {session.profile?.full_name || session.email}. Nộp BTVN bằng
            link HTTP(S) — không upload file.
          </p>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card>
            <p className="text-xs uppercase tracking-wide text-zinc-500">Vai trò</p>
            <p className="mt-2 text-xl font-semibold capitalize">{role}</p>
          </Card>
          <Card>
            <p className="text-xs uppercase tracking-wide text-zinc-500">Khóa học</p>
            <p className="mt-2 text-xl font-semibold">{memberships?.length ?? 0}</p>
          </Card>
          <Card>
            <p className="text-xs uppercase tracking-wide text-zinc-500">
              Thông báo chưa đọc
            </p>
            <p className="mt-2 text-xl font-semibold">{unreadCount ?? 0}</p>
          </Card>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Khóa học của bạn</h2>
            <Link href="/courses" className="text-sm text-indigo-600 hover:underline">
              Xem tất cả
            </Link>
          </div>
          {!memberships?.length ? (
            <EmptyState
              title="Chưa có khóa học"
              description="Hãy nhờ giáo viên thêm bạn vào course_members hoặc seed dữ liệu local."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {memberships.map((m) => {
                const course = one(
                  m.courses as
                    | { id: string; title: string; description: string | null }
                    | { id: string; title: string; description: string | null }[]
                    | null,
                );
                if (!course) return null;
                return (
                  <Card key={course.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/courses/${course.id}`}
                          className="font-medium hover:text-indigo-600"
                        >
                          {course.title}
                        </Link>
                        <p className="mt-1 line-clamp-2 text-sm text-zinc-500">
                          {course.description || "Không có mô tả"}
                        </p>
                      </div>
                      <Badge tone="info">{m.role}</Badge>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {(role === "student" || role === "admin") && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Bài tập đã mở</h2>
            {!studentAssignments?.length ? (
              <EmptyState title="Chưa có bài tập published" />
            ) : (
              <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                {studentAssignments.map((a) => {
                  const course = one(
                    a.courses as
                      | { title: string }
                      | { title: string }[]
                      | null,
                  );
                  return (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                      <div>
                        <Link
                          href={`/assignments/${a.id}`}
                          className="font-medium hover:text-indigo-600"
                        >
                          {a.title}
                        </Link>
                        <p className="text-xs text-zinc-500">
                          {course?.title} · Hạn {formatDateTimeIct(a.due_at)}
                        </p>
                      </div>
                      <Link
                        href={`/assignments/${a.id}`}
                        className="text-sm text-indigo-600 hover:underline"
                      >
                        Nộp link
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {(role === "teacher" || role === "admin") && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Bài cần theo dõi</h2>
              <Link href="/teacher" className="text-sm text-indigo-600 hover:underline">
                Bảng chấm bài
              </Link>
            </div>
            {!teacherAssignments.length ? (
              <EmptyState title="Chưa có assignment trong các course bạn dạy" />
            ) : (
              <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                {teacherAssignments.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div>
                      <Link
                        href={`/teacher/assignments/${a.id}`}
                        className="font-medium hover:text-indigo-600"
                      >
                        {a.title}
                      </Link>
                      <p className="text-xs text-zinc-500">
                        {a.courseTitle} · Hạn {formatDateTimeIct(a.due_at)}
                      </p>
                    </div>
                    <Link
                      href={`/teacher/assignments/${a.id}`}
                      className="text-sm text-indigo-600 hover:underline"
                    >
                      Xem submissions
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
