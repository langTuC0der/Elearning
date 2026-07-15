import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Badge, Card, EmptyState } from "@/components/ui";
import { requireSession } from "@/lib/auth/session";
import { one } from "@/lib/supabase/relations";
import { createClient } from "@/lib/supabase/server";

export default async function CoursesPage() {
  const session = await requireSession();
  const supabase = await createClient();

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", session.userId)
    .is("read_at", null);

  const { data: memberships } = await supabase
    .from("course_members")
    .select("role, courses(*)")
    .eq("user_id", session.userId);

  return (
    <AppShell profile={session.profile} email={session.email} unreadCount={unreadCount ?? 0}>
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Khóa học</h1>
        {!memberships?.length ? (
          <EmptyState
            title="Bạn chưa thuộc khóa học nào"
            description="Teacher/Admin cần thêm bản ghi course_members cho tài khoản của bạn."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {memberships.map((m) => {
              const course = one(
                m.courses as
                  | {
                      id: string;
                      title: string;
                      description: string | null;
                    }
                  | {
                      id: string;
                      title: string;
                      description: string | null;
                    }[]
                  | null,
              );
              if (!course) return null;
              return (
                <Card key={course.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/courses/${course.id}`}
                        className="text-lg font-medium hover:text-indigo-600"
                      >
                        {course.title}
                      </Link>
                      <p className="mt-1 text-sm text-zinc-500">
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
      </div>
    </AppShell>
  );
}
