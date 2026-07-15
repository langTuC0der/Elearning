import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";
import { formatDateTimeIct } from "@/lib/domain/rules";
import { one } from "@/lib/supabase/relations";
import { createClient } from "@/lib/supabase/server";

export default async function TeacherHomePage() {
  const session = await requireRole(["teacher", "admin"]);
  const supabase = await createClient();

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", session.userId)
    .is("read_at", null);

  const { data: assignments } = await supabase
    .from("assignments")
    .select("id, title, due_at, is_published, courses(title)")
    .order("due_at", { ascending: true });

  return (
    <AppShell profile={session.profile} email={session.email} unreadCount={unreadCount ?? 0}>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bảng chấm bài</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Xem submissions link-only của các assignment trong course bạn dạy.
          </p>
        </div>

        {!assignments?.length ? (
          <EmptyState title="Chưa có assignment" />
        ) : (
          <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {assignments.map((a) => {
              const course = one(
                a.courses as { title: string } | { title: string }[] | null,
              );
              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div>
                    <Link
                      href={`/teacher/assignments/${a.id}`}
                      className="font-medium hover:text-indigo-600"
                    >
                      {a.title}
                    </Link>
                    <p className="text-xs text-zinc-500">
                      {course?.title} · {formatDateTimeIct(a.due_at)}
                      {!a.is_published ? " · Nháp" : ""}
                    </p>
                  </div>
                  <Link
                    href={`/teacher/assignments/${a.id}`}
                    className="text-sm text-indigo-600 hover:underline"
                  >
                    Submissions
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
