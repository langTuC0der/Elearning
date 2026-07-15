import { DomainError } from "@/lib/domain/errors";
import {
  assertScoreWithinMax,
  canTeacherTransition,
  computeIsLate,
  isDeadlineClosed,
  studentCanEditSubmission,
  type TeacherAction,
} from "@/lib/domain/rules";
import type { AppRole, SubmissionStatus } from "@/lib/supabase/types";

export type SubmitGuardInput = {
  authenticated: boolean;
  assignmentExists: boolean;
  isPublished: boolean;
  actorRole: AppRole;
  isEnrolledStudent: boolean;
  now: Date;
  dueAt: Date;
  allowLate: boolean;
  existingStatus: SubmissionStatus | null;
};

export type SubmitGuardOk = {
  ok: true;
  isLate: boolean;
  submittedAt: Date;
};

export type SubmitGuardFail = {
  ok: false;
  code: DomainError["code"];
  message: string;
};

/** Fail-fast order from decision-log §3 (without URL validation). */
export function evaluateSubmitGuards(
  input: SubmitGuardInput,
): SubmitGuardOk | SubmitGuardFail {
  if (!input.authenticated) {
    return fail("UNAUTHENTICATED");
  }
  if (!input.assignmentExists) {
    return fail("ASSIGNMENT_NOT_FOUND");
  }
  if (!input.isPublished && input.actorRole === "student") {
    return fail("ASSIGNMENT_UNPUBLISHED");
  }
  if (!input.isEnrolledStudent && input.actorRole !== "admin") {
    return fail("NOT_ENROLLED");
  }
  if (isDeadlineClosed(input.now, input.dueAt, input.allowLate)) {
    return fail("DEADLINE_CLOSED");
  }
  if (!studentCanEditSubmission(input.existingStatus)) {
    return fail("SUBMISSION_LOCKED");
  }

  const submittedAt = input.now;
  return {
    ok: true,
    submittedAt,
    isLate: computeIsLate(submittedAt, input.dueAt),
  };
}

export type GradeGuardInput = {
  authenticated: boolean;
  submissionExists: boolean;
  actorRole: AppRole;
  isCourseTeacher: boolean;
  currentStatus: SubmissionStatus;
  score: number;
  maxScore: number;
  action: TeacherAction;
};

export function evaluateTeacherMutation(
  input: GradeGuardInput,
): { ok: true } | SubmitGuardFail {
  if (!input.authenticated) return fail("UNAUTHENTICATED");
  if (!input.submissionExists) return fail("SUBMISSION_NOT_FOUND");
  if (input.actorRole !== "admin" && !input.isCourseTeacher) {
    return fail("FORBIDDEN");
  }
  if (!canTeacherTransition(input.currentStatus, input.action)) {
    return fail("INVALID_TRANSITION");
  }
  if (input.action === "grade") {
    if (!assertScoreWithinMax(input.score, input.maxScore)) {
      return {
        ok: false,
        code: "SCORE_OUT_OF_RANGE",
        message: `Điểm phải từ 0 đến ${input.maxScore}.`,
      };
    }
  }
  return { ok: true };
}

function fail(code: DomainError["code"]): SubmitGuardFail {
  const err = new DomainError(code);
  return { ok: false, code, message: err.message };
}

/**
 * Builds the submission upsert payload after guards + validation pass.
 * Pure helper used by server action and integration tests.
 */
export function buildSubmissionUpsertPayload(args: {
  assignmentId: string;
  userId: string;
  submissionUrl: string;
  note: string | null;
  submittedAt: Date;
  isLate: boolean;
}) {
  return {
    assignment_id: args.assignmentId,
    user_id: args.userId,
    submission_url: args.submissionUrl,
    note: args.note,
    submitted_at: args.submittedAt.toISOString(),
    status: "submitted" as const,
    is_late: args.isLate,
  };
}

export function buildProgressCompletedPayload(args: {
  userId: string;
  assignmentId: string;
  completedAt: Date;
}) {
  return {
    user_id: args.userId,
    assignment_id: args.assignmentId,
    status: "completed" as const,
    completed_at: args.completedAt.toISOString(),
  };
}

export function buildTeacherNotificationRows(args: {
  teacherIds: string[];
  studentName: string;
  assignmentTitle: string;
  assignmentId: string;
  submissionId: string;
  studentId: string;
  submissionUrl: string;
}) {
  return args.teacherIds.map((userId) => ({
    user_id: userId,
    type: "submission_received" as const,
    title: `${args.studentName} đã nộp link BTVN: ${args.assignmentTitle}`,
    body: "Có bài nộp link mới cần chấm.",
    payload: {
      assignment_id: args.assignmentId,
      submission_id: args.submissionId,
      student_id: args.studentId,
      submission_url: args.submissionUrl,
    },
  }));
}
