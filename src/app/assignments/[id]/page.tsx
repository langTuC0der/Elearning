import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { CopyButton } from "@/components/copy-button";
import { SubmitForm } from "@/components/submit-form";
import { Badge, Card, statusLabel } from "@/components/ui";
import { requireSession } from "@/lib/auth/session";
import {
  formatDateTimeIct,
  isDeadlineClosed,
  studentCanEditSubmission,
} from "@/lib/domain/rules";
import { detectSuggestedDomain } from "@/lib/domain/url-hints";
import { SafeMarkdown } from "@/lib/markdown/safe-render";
import { one } from "@/lib/supabase/relations";
import type { Assignment, Submission } from "@/lib/supabase/types";
import { createClient } from "@/lib/supabase/server";

export default async function AssignmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireSession();
  const supabase = await createClient();

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", session.userId)
    .is("read_at", null);

  const { data: assignment } = await supabase
    .from("assignments")
    .select("*, courses(id, title)")
    .eq("id", id)
    .maybeSingle();

  if (!assignment) notFound();

  const assignmentRow = assignment as Assignment & {
    courses: { id: string; title: string } | { id: string; title: string }[] | null;
  };
  const course = one(assignmentRow.courses);

  const { data: submissionData } = await supabase
    .from("submissions")
    .select("*")
    .eq("assignment_id", id)
    .eq("user_id", session.userId)
    .maybeSingle();

  const submission = submissionData as Submission | null;

  const now = new Date();
  const dueAt = new Date(assignmentRow.due_at);
  const closed = isDeadlineClosed(now, dueAt, assignmentRow.allow_late);
  const canEdit =
    !closed && studentCanEditSubmission(submission?.status ?? null);
  const st = submission ? statusLabel(submission.status) : null;

  let lockReason: string | undefined;
  if (closed) lockReason = "Đã hết hạn nộp bài.";
  else if (submission?.status === "graded") {
    lockReason =
      "Bài đã chấm; không thể sửa link. Liên hệ giáo viên nếu cần trả bài.";
  }

  return (
    <AppShell profile={session.profile} email={session.email} unreadCount={unreadCount ?? 0}>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          {course ? (
            <Link
              href={`/courses/${course.id}`}
              className="text-sm text-indigo-600 hover:underline"
            >
              ← {course.title}
            </Link>
          ) : null}
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            {assignmentRow.title}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Hạn nộp: {formatDateTimeIct(assignmentRow.due_at)}
            {assignmentRow.allow_late ? " · Cho phép nộp trễ" : " · Không nộp trễ"}
          </p>
        </div>

        {assignmentRow.description_md ? (
          <Card>
            <h2 className="text-sm font-semibold">Mô tả</h2>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-zinc-700 dark:text-zinc-300">
              {assignmentRow.description_md}
            </pre>
          </Card>
        ) : null}

        {submission ? (
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold">Bài đã nộp</h2>
              {st ? <Badge tone={st.tone}>{st.label}</Badge> : null}
              {submission.is_late ? <Badge tone="warn">Nộp trễ</Badge> : null}
              {detectSuggestedDomain(submission.submission_url) ? (
                <Badge tone="info">
                  {detectSuggestedDomain(submission.submission_url)}
                </Badge>
              ) : (
                <Badge tone="neutral">Link ngoài</Badge>
              )}
            </div>
            <p className="text-sm">
              <a
                href={submission.submission_url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-indigo-600 hover:underline"
              >
                {submission.submission_url}
              </a>
            </p>
            <div className="flex flex-wrap gap-2">
              <CopyButton value={submission.submission_url} label="Copy link" />
            </div>
            <p className="text-xs text-zinc-500">
              Nộp lúc {formatDateTimeIct(submission.submitted_at)}
            </p>
            {submission.note ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
                Ghi chú: {submission.note}
              </p>
            ) : null}
            {submission.status === "graded" || submission.status === "returned" ? (
              <div className="rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-950">
                {submission.score != null ? (
                  <p className="font-medium">
                    Điểm: {submission.score}/{assignmentRow.max_score}
                  </p>
                ) : null}
                {submission.feedback_md ? (
                  <div className="mt-2">
                    <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-500">
                      Phản hồi giáo viên
                    </p>
                    <SafeMarkdown source={submission.feedback_md} />
                  </div>
                ) : null}
              </div>
            ) : null}
          </Card>
        ) : null}

        <Card>
          <h2 className="mb-3 text-sm font-semibold">
            {submission ? "Cập nhật link" : "Nộp bài bằng link"}
          </h2>
          <SubmitForm
            assignmentId={id}
            initialUrl={submission?.submission_url ?? ""}
            initialNote={submission?.note}
            locked={!canEdit}
            lockReason={lockReason}
            ctaLabel={submission ? "Cập nhật link" : "Nộp bài"}
          />
        </Card>
      </div>
    </AppShell>
  );
}
