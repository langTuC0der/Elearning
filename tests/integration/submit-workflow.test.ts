import { describe, expect, it } from "vitest";
import {
  buildProgressCompletedPayload,
  buildSubmissionUpsertPayload,
  buildTeacherNotificationRows,
  evaluateSubmitGuards,
  evaluateTeacherMutation,
} from "@/lib/domain/workflow";
import { submitAssignmentSchema } from "@/lib/domain/validation";

const assignmentId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const studentId = "22222222-2222-2222-2222-222222222222";
const teacherId = "11111111-1111-1111-1111-111111111111";
const dueAt = new Date("2026-07-14T16:59:00.000Z");

function baseSubmit(overrides: Partial<Parameters<typeof evaluateSubmitGuards>[0]> = {}) {
  return evaluateSubmitGuards({
    authenticated: true,
    assignmentExists: true,
    isPublished: true,
    actorRole: "student",
    isEnrolledStudent: true,
    now: new Date("2026-07-14T10:00:00.000Z"),
    dueAt,
    allowLate: false,
    existingStatus: null,
    ...overrides,
  });
}

describe("integration: submit workflow guards", () => {
  it("happy path: first submit before deadline", () => {
    const result = baseSubmit();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.isLate).toBe(false);

    const parsed = submitAssignmentSchema.parse({
      assignmentId,
      submissionUrl: "https://github.com/demo/work",
      note: "done",
    });

    const payload = buildSubmissionUpsertPayload({
      assignmentId: parsed.assignmentId,
      userId: studentId,
      submissionUrl: parsed.submissionUrl,
      note: parsed.note,
      submittedAt: result.submittedAt,
      isLate: result.isLate,
    });

    expect(payload).toMatchObject({
      assignment_id: assignmentId,
      user_id: studentId,
      submission_url: "https://github.com/demo/work",
      note: "done",
      status: "submitted",
      is_late: false,
    });

    const progress = buildProgressCompletedPayload({
      userId: studentId,
      assignmentId,
      completedAt: result.submittedAt,
    });
    expect(progress.status).toBe("completed");

    const notifications = buildTeacherNotificationRows({
      teacherIds: [teacherId],
      studentName: "Demo Student",
      assignmentTitle: "HW1",
      assignmentId,
      submissionId: "cccccccc-cccc-cccc-cccc-cccccccccccc",
      studentId,
      submissionUrl: parsed.submissionUrl,
    });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe("submission_received");
    expect(notifications[0].user_id).toBe(teacherId);
  });

  it("rejects unauthenticated", () => {
    const result = baseSubmit({ authenticated: false });
    expect(result).toMatchObject({ ok: false, code: "UNAUTHENTICATED" });
  });

  it("rejects missing assignment", () => {
    const result = baseSubmit({ assignmentExists: false });
    expect(result).toMatchObject({ ok: false, code: "ASSIGNMENT_NOT_FOUND" });
  });

  it("rejects unpublished for student (D-06)", () => {
    const result = baseSubmit({ isPublished: false });
    expect(result).toMatchObject({ ok: false, code: "ASSIGNMENT_UNPUBLISHED" });
  });

  it("allows admin on unpublished", () => {
    const result = baseSubmit({
      isPublished: false,
      actorRole: "admin",
      isEnrolledStudent: false,
    });
    expect(result.ok).toBe(true);
  });

  it("rejects not enrolled", () => {
    const result = baseSubmit({ isEnrolledStudent: false });
    expect(result).toMatchObject({ ok: false, code: "NOT_ENROLLED" });
  });

  it("rejects after deadline when allow_late=false (D-01)", () => {
    const result = baseSubmit({
      now: new Date("2026-07-14T17:00:00.000Z"),
      allowLate: false,
    });
    expect(result).toMatchObject({ ok: false, code: "DEADLINE_CLOSED" });
  });

  it("allows late submit when allow_late=true and sets is_late", () => {
    const result = baseSubmit({
      now: new Date("2026-07-14T17:00:00.000Z"),
      allowLate: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.isLate).toBe(true);
  });

  it("allows update when status=submitted", () => {
    const result = baseSubmit({ existingStatus: "submitted" });
    expect(result.ok).toBe(true);
  });

  it("allows resubmit when status=returned → treated as editable", () => {
    const result = baseSubmit({ existingStatus: "returned" });
    expect(result.ok).toBe(true);
  });

  it("locks graded submission (D-02)", () => {
    const result = baseSubmit({ existingStatus: "graded" });
    expect(result).toMatchObject({ ok: false, code: "SUBMISSION_LOCKED" });
  });

  it("fail-fast: unpublished before deadline check", () => {
    const result = baseSubmit({
      isPublished: false,
      now: new Date("2026-07-14T17:00:00.000Z"),
      allowLate: false,
    });
    expect(result).toMatchObject({ ok: false, code: "ASSIGNMENT_UNPUBLISHED" });
  });
});

describe("integration: teacher grade/return workflow", () => {
  it("grades submitted work with valid score", () => {
    const result = evaluateTeacherMutation({
      authenticated: true,
      submissionExists: true,
      actorRole: "teacher",
      isCourseTeacher: true,
      currentStatus: "submitted",
      score: 8.5,
      maxScore: 10,
      action: "grade",
    });
    expect(result.ok).toBe(true);
  });

  it("rejects score above max_score", () => {
    const result = evaluateTeacherMutation({
      authenticated: true,
      submissionExists: true,
      actorRole: "teacher",
      isCourseTeacher: true,
      currentStatus: "submitted",
      score: 11,
      maxScore: 10,
      action: "grade",
    });
    expect(result).toMatchObject({ ok: false, code: "SCORE_OUT_OF_RANGE" });
  });

  it("rejects unrelated teacher", () => {
    const result = evaluateTeacherMutation({
      authenticated: true,
      submissionExists: true,
      actorRole: "teacher",
      isCourseTeacher: false,
      currentStatus: "submitted",
      score: 5,
      maxScore: 10,
      action: "grade",
    });
    expect(result).toMatchObject({ ok: false, code: "FORBIDDEN" });
  });

  it("rejects grading already graded without return", () => {
    const result = evaluateTeacherMutation({
      authenticated: true,
      submissionExists: true,
      actorRole: "teacher",
      isCourseTeacher: true,
      currentStatus: "graded",
      score: 5,
      maxScore: 10,
      action: "grade",
    });
    expect(result).toMatchObject({ ok: false, code: "INVALID_TRANSITION" });
  });

  it("returns graded work so student can resubmit", () => {
    const result = evaluateTeacherMutation({
      authenticated: true,
      submissionExists: true,
      actorRole: "teacher",
      isCourseTeacher: true,
      currentStatus: "graded",
      score: 0,
      maxScore: 10,
      action: "return",
    });
    expect(result.ok).toBe(true);
  });

  it("admin can grade without course membership flag", () => {
    const result = evaluateTeacherMutation({
      authenticated: true,
      submissionExists: true,
      actorRole: "admin",
      isCourseTeacher: false,
      currentStatus: "submitted",
      score: 9,
      maxScore: 10,
      action: "grade",
    });
    expect(result.ok).toBe(true);
  });
});

describe("integration: end-to-end state story (pure)", () => {
  it("submit → grade → return → resubmit late", () => {
    // 1) submit on time
    let g = baseSubmit({ now: new Date("2026-07-14T10:00:00.000Z") });
    expect(g.ok).toBe(true);

    // 2) grade
    let t = evaluateTeacherMutation({
      authenticated: true,
      submissionExists: true,
      actorRole: "teacher",
      isCourseTeacher: true,
      currentStatus: "submitted",
      score: 7,
      maxScore: 10,
      action: "grade",
    });
    expect(t.ok).toBe(true);

    // 3) student cannot edit while graded
    g = baseSubmit({ existingStatus: "graded" });
    expect(g).toMatchObject({ ok: false, code: "SUBMISSION_LOCKED" });

    // 4) teacher returns
    t = evaluateTeacherMutation({
      authenticated: true,
      submissionExists: true,
      actorRole: "teacher",
      isCourseTeacher: true,
      currentStatus: "graded",
      score: 7,
      maxScore: 10,
      action: "return",
    });
    expect(t.ok).toBe(true);

    // 5) student resubmits after deadline with allow_late
    g = baseSubmit({
      existingStatus: "returned",
      now: new Date("2026-07-14T18:00:00.000Z"),
      allowLate: true,
    });
    expect(g.ok).toBe(true);
    if (g.ok) expect(g.isLate).toBe(true);
  });
});
