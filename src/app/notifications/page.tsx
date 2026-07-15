import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { markNotificationRead } from "@/lib/actions/submissions";
import { Badge, Button, EmptyState } from "@/components/ui";
import { requireSession } from "@/lib/auth/session";
import { formatDateTimeIct } from "@/lib/domain/rules";
import { createClient } from "@/lib/supabase/server";

export default async function NotificationsPage() {
  const session = await requireSession();
  const supabase = await createClient();

  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", session.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  const unreadCount = notifications?.filter((n) => !n.read_at).length ?? 0;

  return (
    <AppShell profile={session.profile} email={session.email} unreadCount={unreadCount}>
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Thông báo</h1>
        {!notifications?.length ? (
          <EmptyState title="Chưa có thông báo" />
        ) : (
          <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {notifications.map((n) => {
              const payload = n.payload as {
                assignment_id?: string;
                submission_id?: string;
              };
              const href = payload.assignment_id
                ? session.profile?.role === "teacher" ||
                  session.profile?.role === "admin"
                  ? `/teacher/assignments/${payload.assignment_id}`
                  : `/assignments/${payload.assignment_id}`
                : null;

              return (
                <li key={n.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{n.title}</p>
                      {!n.read_at ? <Badge tone="info">Mới</Badge> : null}
                    </div>
                    {n.body ? (
                      <p className="text-sm text-zinc-600 dark:text-zinc-300">{n.body}</p>
                    ) : null}
                    <p className="text-xs text-zinc-500">
                      {formatDateTimeIct(n.created_at)}
                    </p>
                    {href ? (
                      <Link href={href} className="text-sm text-indigo-600 hover:underline">
                        Mở liên quan
                      </Link>
                    ) : null}
                  </div>
                  {!n.read_at ? (
                    <form
                      action={async () => {
                        "use server";
                        await markNotificationRead(n.id);
                      }}
                    >
                      <Button type="submit" variant="ghost">
                        Đánh dấu đã đọc
                      </Button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
