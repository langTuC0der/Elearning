import type { SubmissionStatus } from "@/lib/supabase/types";

/** D-01: is_late := submitted_at > due_at (strict greater than). */
export function computeIsLate(submittedAt: Date, dueAt: Date): boolean {
  return submittedAt.getTime() > dueAt.getTime();
}

/** D-01: window closed when now > due_at AND allow_late is false. */
export function isDeadlineClosed(
  now: Date,
  dueAt: Date,
  allowLate: boolean,
): boolean {
  if (now.getTime() <= dueAt.getTime()) return false;
  return !allowLate;
}

/** D-02: student may edit when no row, or status is submitted/returned. */
export function studentCanEditSubmission(
  status: SubmissionStatus | null | undefined,
): boolean {
  if (status == null) return true;
  return status === "submitted" || status === "returned";
}

export function assertScoreWithinMax(score: number, maxScore: number): boolean {
  return score >= 0 && score <= maxScore;
}

export type TeacherAction = "grade" | "return";

export function canTeacherTransition(
  current: SubmissionStatus,
  action: TeacherAction,
): boolean {
  if (action === "grade") {
    return current === "submitted" || current === "returned";
  }
  if (action === "return") {
    return current === "graded" || current === "submitted";
  }
  return false;
}

export const DISPLAY_TIME_ZONE = "Asia/Ho_Chi_Minh";

export function formatDateTimeIct(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: DISPLAY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date) + " (GMT+7)";
}
