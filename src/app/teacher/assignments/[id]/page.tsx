import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ExportGradesButton } from "@/components/export-grades-button";
import { GradeForm } from "@/components/grade-form";
import { TeacherFilters } from "@/components/teacher-filters";
import { Badge, Card, EmptyState, statusLabel } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";
import { formatDateTimeIct } from "@/lib/domain/rules";
import { detectSuggestedDomain } from "@/lib/domain/url-hints";
import { SafeMarkdown } from "@/lib/markdown/safe-render";
import { one } from "@/lib/supabase/relations";
import type { Assignment, Submission } from "@/lib/supabase/types";
import { createClient } from "@/lib/supabase/server";

export default async function TeacherAssignmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; late?: string; q?: string }>;
}) {
  const { id } = await params;
  const filters = await searchParams;
  const session = await requireRole(["teacher", "admin"]);
  const supabase = await createClient();

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", session.userId)
    .is("read_at", null);

  const { data: assignment } = await supabase
    .from("assignments")
    .select("*, courses(title)")
    .eq("id", id)
    .maybeSingle();

  if (!assignment) notFound();

  const assignmentRow = assignment as Assignment & {
    courses: { title: string } | { title: string }[] | null;
  };

  let query = supabase
    .from("submissions")
    .select("*")
    .eq("assignment_id", id)
    .order("submitted_at", { ascending: false });

  if (
    filters.status === "submitted" ||
    filters.status === "graded" ||
    filters.status === "returned"
  ) {
    query = query.eq("status", filters.status);
  }
  if (filters.late === "1") query = query.eq("is_late", true);
  if (filters.late === "0") query = query.eq("is_late", false);

  const { data: submissionsData, error: subErr } = await query;
  if (subErr) {
    console.error("[teacher submissions]", subErr);
  }

  let submissions = (submissionsData ?? []) as Submission[];

  const userIds = [...new Set(submissions.map((s) => s.user_id))];
  const profileMap = new Map<
    string,
    { full_name: string; email: string | null }
  >();
  if (userIds.length) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", userIds);
    for (const p of profiles ?? []) {
      profileMap.set(p.id, {
        full_name: p.full_name,
        email: p.email,
      });
    }
  }

  if (filters.q?.trim()) {
    const q = filters.q.trim().toLowerCase();
    submissions = submissions.filter((s) => {
      const student = profileMap.get(s.user_id);
      const hay = [
        student?.full_name,
        student?.email,
        s.submission_url,
        s.note,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  const course = one(assignmentRow.courses);

  return (
    <AppShell profile={session.profile} email={session.email} unreadCount={unreadCount ?? 0}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link href="/teacher" className="text-sm text-indigo-600 hover:underline">
              ← Bảng chấm bài
            </Link>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">
              {assignmentRow.title}
            </h1>
            <p className="text-sm text-zinc-500">
              {course?.title} · Hạn {formatDateTimeIct(assignmentRow.due_at)} · max{" "}
              {assignmentRow.max_score}
            </p>
          </div>
          <ExportGradesButton assignmentId={id} />
        </div>

        <Suspense fallback={null}>
          <TeacherFilters />
        </Suspense>

        {!submissions.length ? (
          <EmptyState
            title="Không có bài nộp phù hợp bộ lọc"
            description="Thử xóa bộ lọc hoặc chờ học sinh nộp link."
          />
        ) : (
          <div className="space-y-4">
            {submissions.map((s) => {
              const student = profileMap.get(s.user_id) ?? null;
              const st = statusLabel(s.status);
              const domain = detectSuggestedDomain(s.submission_url);
              return (
                <Card key={s.id} className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">
                        {student?.full_name || student?.email || s.user_id}
                      </p>
                      <p className="mt-1 break-all text-sm">
                        <a
                          href={s.submission_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-600 hover:underline"
                        >
                          {s.submission_url}
                        </a>
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        {formatDateTimeIct(s.submitted_at)}
                        {s.note ? ` · ${s.note}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={st.tone}>{st.label}</Badge>
                      {s.is_late ? <Badge tone="warn">Nộp trễ</Badge> : null}
                      {domain ? <Badge tone="info">{domain}</Badge> : null}
                      {s.score != null ? (
                        <Badge tone="success">
                          {s.score}/{assignmentRow.max_score}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  {s.feedback_md ? (
                    <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950">
                      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-500">
                        Feedback hiện tại
                      </p>
                      <SafeMarkdown source={s.feedback_md} />
                    </div>
                  ) : null}
                  <GradeForm
                    submissionId={s.id}
                    maxScore={Number(assignmentRow.max_score)}
                    initialScore={s.score}
                    initialFeedback={s.feedback_md}
                  />
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
