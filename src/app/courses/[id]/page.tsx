import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Badge, EmptyState } from "@/components/ui";
import { requireSession } from "@/lib/auth/session";
import { formatDateTimeIct } from "@/lib/domain/rules";
import { createClient } from "@/lib/supabase/server";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireSession();
  const supabase = await createClient();
  const role = session.profile?.role ?? "student";

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", session.userId)
    .is("read_at", null);

  const { data: course } = await supabase
    .from("courses")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!course) notFound();

  let assignmentsQuery = supabase
    .from("assignments")
    .select("*")
    .eq("course_id", id)
    .order("due_at", { ascending: true });

  // Students only see published (also enforced by RLS)
  if (role === "student") {
    assignmentsQuery = assignmentsQuery.eq("is_published", true);
  }

  const { data: assignments } = await assignmentsQuery;

  return (
    <AppShell profile={session.profile} email={session.email} unreadCount={unreadCount ?? 0}>
      <div className="space-y-6">
        <div>
          <Link href="/courses" className="text-sm text-indigo-600 hover:underline">
            ← Khóa học
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">{course.title}</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {course.description || "Không có mô tả"}
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Bài tập</h2>
          {!assignments?.length ? (
            <EmptyState title="Chưa có bài tập" />
          ) : (
            <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
              {assignments.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={
                          role === "teacher" || role === "admin"
                            ? `/teacher/assignments/${a.id}`
                            : `/assignments/${a.id}`
                        }
                        className="font-medium hover:text-indigo-600"
                      >
                        {a.title}
                      </Link>
                      {!a.is_published ? <Badge tone="warn">Nháp</Badge> : null}
                      {a.allow_late ? <Badge tone="neutral">Cho nộp trễ</Badge> : null}
                    </div>
                    <p className="text-xs text-zinc-500">
                      Hạn: {formatDateTimeIct(a.due_at)} · max {a.max_score} điểm
                    </p>
                  </div>
                  <Link
                    href={
                      role === "teacher" || role === "admin"
                        ? `/teacher/assignments/${a.id}`
                        : `/assignments/${a.id}`
                    }
                    className="text-sm text-indigo-600 hover:underline"
                  >
                    {role === "teacher" || role === "admin" ? "Chấm bài" : "Nộp link"}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
