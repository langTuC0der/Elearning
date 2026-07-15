"use server";

import { revalidatePath } from "next/cache";
import { DomainError, isDomainError } from "@/lib/domain/errors";
import {
  fieldErrorsFromZod,
  gradeSubmissionSchema,
  returnSubmissionSchema,
  submitAssignmentSchema,
} from "@/lib/domain/validation";
import {
  buildProgressCompletedPayload,
  buildSubmissionUpsertPayload,
  buildTeacherNotificationRows,
  evaluateSubmitGuards,
  evaluateTeacherMutation,
} from "@/lib/domain/workflow";
import { createClient } from "@/lib/supabase/server";
import type { Assignment, Profile, Submission } from "@/lib/supabase/types";
import { ZodError } from "zod";

export type ActionResult<T = unknown> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: string;
      message: string;
      fieldErrors?: Record<string, string>;
    };

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new DomainError("UNAUTHENTICATED");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    throw new DomainError("UNAUTHENTICATED", "Không tìm thấy hồ sơ người dùng.");
  }

  return { supabase, user, profile: profile as Profile };
}

function toResult<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  return fn()
    .then((data) => ({ ok: true as const, data }))
    .catch((error: unknown) => {
      if (error instanceof ZodError) {
        return {
          ok: false as const,
          code: "VALIDATION_ERROR",
          message: "Dữ liệu không hợp lệ.",
          fieldErrors: fieldErrorsFromZod(error),
        };
      }
      if (isDomainError(error)) {
        return {
          ok: false as const,
          code: error.code,
          message: error.message,
          fieldErrors: error.fieldErrors,
        };
      }
      console.error("[action]", error);
      return {
        ok: false as const,
        code: "INTERNAL_ERROR",
        message: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại.",
      };
    });
}

export async function submitAssignment(input: unknown): Promise<
  ActionResult<{ submissionId: string }>
> {
  return toResult(async () => {
    const parsed = submitAssignmentSchema.parse(input);
    const { supabase, user, profile } = await requireUser();

    const { data: assignmentRow, error: aErr } = await supabase
      .from("assignments")
      .select("*")
      .eq("id", parsed.assignmentId)
      .maybeSingle();

    if (aErr || !assignmentRow) {
      throw new DomainError("ASSIGNMENT_NOT_FOUND");
    }

    const assignment = assignmentRow as Assignment;

    const { data: membership } = await supabase
      .from("course_members")
      .select("id, role")
      .eq("course_id", assignment.course_id)
      .eq("user_id", user.id)
      .maybeSingle();

    const { data: existingRow } = await supabase
      .from("submissions")
      .select("*")
      .eq("assignment_id", parsed.assignmentId)
      .eq("user_id", user.id)
      .maybeSingle();

    const existing = existingRow as Submission | null;
    const now = new Date();

    const guard = evaluateSubmitGuards({
      authenticated: true,
      assignmentExists: true,
      isPublished: assignment.is_published,
      actorRole: profile.role,
      isEnrolledStudent: Boolean(membership && membership.role === "student"),
      now,
      dueAt: new Date(assignment.due_at),
      allowLate: assignment.allow_late,
      existingStatus: existing?.status ?? null,
    });

    if (!guard.ok) {
      throw new DomainError(guard.code, guard.message);
    }

    const payload = buildSubmissionUpsertPayload({
      assignmentId: parsed.assignmentId,
      userId: user.id,
      submissionUrl: parsed.submissionUrl,
      note: parsed.note,
      submittedAt: guard.submittedAt,
      isLate: guard.isLate,
    });

    const { data: upserted, error: upErr } = await supabase
      .from("submissions")
      .upsert(payload, { onConflict: "assignment_id,user_id" })
      .select("id")
      .single();

    if (upErr || !upserted) {
      console.error(upErr);
      throw new DomainError(
        "INTERNAL_ERROR",
        upErr?.message ?? "Không lưu được bài nộp.",
      );
    }

    const { error: progErr } = await supabase.from("progress").upsert(
      buildProgressCompletedPayload({
        userId: user.id,
        assignmentId: parsed.assignmentId,
        completedAt: guard.submittedAt,
      }),
      { onConflict: "user_id,assignment_id" },
    );
    if (progErr) {
      console.error("[progress]", progErr);
    }

    const { data: teachers } = await supabase
      .from("course_members")
      .select("user_id")
      .eq("course_id", assignment.course_id)
      .eq("role", "teacher");

    if (teachers?.length) {
      const rows = buildTeacherNotificationRows({
        teacherIds: teachers.map((t: { user_id: string }) => t.user_id),
        studentName: profile.full_name || "Học sinh",
        assignmentTitle: assignment.title,
        assignmentId: assignment.id,
        submissionId: upserted.id as string,
        studentId: user.id,
        submissionUrl: parsed.submissionUrl,
      });
      const { error: nErr } = await supabase.from("notifications").insert(rows);
      if (nErr) console.error("[notifications]", nErr);
    }

    const { error: auditErr } = await supabase.from("audit_events").insert({
      actor_id: user.id,
      action: "submission_upsert",
      entity_type: "submission",
      entity_id: upserted.id,
      payload: {
        assignment_id: assignment.id,
        is_late: guard.isLate,
        submission_url: parsed.submissionUrl,
      },
    });
    if (auditErr) console.error("[audit]", auditErr);

    revalidatePath(`/assignments/${parsed.assignmentId}`);
    revalidatePath("/dashboard");
    revalidatePath("/notifications");

    return { submissionId: upserted.id as string };
  });
}

type SubmissionWithAssignment = Submission & {
  assignments: Pick<Assignment, "id" | "course_id" | "title" | "max_score"> | null;
};

export async function gradeSubmission(input: unknown): Promise<
  ActionResult<{ submissionId: string }>
> {
  return toResult(async () => {
    const parsed = gradeSubmissionSchema.parse(input);
    const { supabase, user, profile } = await requireUser();

    const { data: row, error } = await supabase
      .from("submissions")
      .select("*, assignments(id, course_id, title, max_score)")
      .eq("id", parsed.submissionId)
      .maybeSingle();

    if (error || !row) {
      throw new DomainError("SUBMISSION_NOT_FOUND");
    }

    const submission = row as SubmissionWithAssignment;
    const assignment = submission.assignments;

    if (!assignment) {
      throw new DomainError("ASSIGNMENT_NOT_FOUND");
    }

    const { data: membership } = await supabase
      .from("course_members")
      .select("role")
      .eq("course_id", assignment.course_id)
      .eq("user_id", user.id)
      .maybeSingle();

    const guard = evaluateTeacherMutation({
      authenticated: true,
      submissionExists: true,
      actorRole: profile.role,
      isCourseTeacher: Boolean(membership && membership.role === "teacher"),
      currentStatus: submission.status,
      score: parsed.score,
      maxScore: Number(assignment.max_score),
      action: "grade",
    });
    if (!guard.ok) {
      throw new DomainError(guard.code, guard.message);
    }

    const gradedAt = new Date().toISOString();
    const { error: upErr } = await supabase
      .from("submissions")
      .update({
        score: parsed.score,
        feedback_md: parsed.feedbackMd,
        graded_by: user.id,
        graded_at: gradedAt,
        status: "graded",
      })
      .eq("id", parsed.submissionId);

    if (upErr) {
      throw new DomainError("INTERNAL_ERROR", upErr.message);
    }

    const { error: nErr } = await supabase.from("notifications").insert({
      user_id: submission.user_id,
      type: "submission_graded",
      title: `Bài “${assignment.title}” đã được chấm`,
      body: parsed.feedbackMd,
      payload: {
        assignment_id: assignment.id,
        submission_id: submission.id,
        score: parsed.score,
      },
    });
    if (nErr) console.error("[notifications]", nErr);

    const { error: auditErr } = await supabase.from("audit_events").insert({
      actor_id: user.id,
      action: "submission_grade",
      entity_type: "submission",
      entity_id: submission.id,
      payload: {
        assignment_id: assignment.id,
        score: parsed.score,
        student_id: submission.user_id,
      },
    });
    if (auditErr) console.error("[audit]", auditErr);

    revalidatePath(`/teacher/assignments/${assignment.id}`);
    revalidatePath(`/assignments/${assignment.id}`);
    revalidatePath("/notifications");

    return { submissionId: submission.id };
  });
}

export async function returnSubmission(input: unknown): Promise<
  ActionResult<{ submissionId: string }>
> {
  return toResult(async () => {
    const parsed = returnSubmissionSchema.parse(input);
    const { supabase, user, profile } = await requireUser();

    const { data: row, error } = await supabase
      .from("submissions")
      .select("*, assignments(id, course_id, title, max_score)")
      .eq("id", parsed.submissionId)
      .maybeSingle();

    if (error || !row) {
      throw new DomainError("SUBMISSION_NOT_FOUND");
    }

    const submission = row as SubmissionWithAssignment;
    const assignment = submission.assignments;

    if (!assignment) {
      throw new DomainError("ASSIGNMENT_NOT_FOUND");
    }

    const { data: membership } = await supabase
      .from("course_members")
      .select("role")
      .eq("course_id", assignment.course_id)
      .eq("user_id", user.id)
      .maybeSingle();

    const guard = evaluateTeacherMutation({
      authenticated: true,
      submissionExists: true,
      actorRole: profile.role,
      isCourseTeacher: Boolean(membership && membership.role === "teacher"),
      currentStatus: submission.status,
      score: 0,
      maxScore: Number(assignment.max_score ?? 10),
      action: "return",
    });
    if (!guard.ok) {
      throw new DomainError(guard.code, guard.message);
    }

    const { error: upErr } = await supabase
      .from("submissions")
      .update({
        status: "returned",
        feedback_md: parsed.feedbackMd ?? submission.feedback_md,
        graded_by: user.id,
        graded_at: new Date().toISOString(),
      })
      .eq("id", parsed.submissionId);

    if (upErr) {
      throw new DomainError("INTERNAL_ERROR", upErr.message);
    }

    const { error: nErr } = await supabase.from("notifications").insert({
      user_id: submission.user_id,
      type: "submission_returned",
      title: `Giáo viên yêu cầu cập nhật link bài “${assignment.title}”`,
      body: parsed.feedbackMd,
      payload: {
        assignment_id: assignment.id,
        submission_id: submission.id,
      },
    });
    if (nErr) console.error("[notifications]", nErr);

    const { error: auditErr } = await supabase.from("audit_events").insert({
      actor_id: user.id,
      action: "submission_return",
      entity_type: "submission",
      entity_id: submission.id,
      payload: {
        assignment_id: assignment.id,
        student_id: submission.user_id,
      },
    });
    if (auditErr) console.error("[audit]", auditErr);

    revalidatePath(`/teacher/assignments/${assignment.id}`);
    revalidatePath(`/assignments/${assignment.id}`);
    revalidatePath("/notifications");

    return { submissionId: submission.id };
  });
}

export async function markNotificationRead(
  notificationId: string,
): Promise<ActionResult<{ id: string }>> {
  return toResult(async () => {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("user_id", user.id);

    if (error) {
      throw new DomainError("INTERNAL_ERROR", error.message);
    }

    revalidatePath("/notifications");
    return { id: notificationId };
  });
}
