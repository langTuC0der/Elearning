import { describe, expect, it } from "vitest";
import {
  assertScoreWithinMax,
  canTeacherTransition,
  computeIsLate,
  isDeadlineClosed,
  studentCanEditSubmission,
} from "../../src/lib/domain/rules";
import {
  safeParseSubmitAssignment,
  SUBMISSION_NOTE_MAX,
  SUBMISSION_URL_MAX,
} from "../../src/lib/domain/validation";

describe("computeIsLate (D-01)", () => {
  const due = new Date("2026-07-14T16:59:00.000Z");

  it("is false when submitted_at == due_at", () => {
    expect(computeIsLate(due, due)).toBe(false);
  });

  it("is false when submitted before due", () => {
    expect(computeIsLate(new Date("2026-07-14T16:58:00.000Z"), due)).toBe(false);
  });

  it("is true when submitted after due", () => {
    expect(computeIsLate(new Date("2026-07-14T17:00:00.000Z"), due)).toBe(true);
  });
});

describe("isDeadlineClosed (D-01)", () => {
  const due = new Date("2026-07-14T16:59:00.000Z");

  it("open before due", () => {
    expect(
      isDeadlineClosed(new Date("2026-07-14T16:58:00.000Z"), due, false),
    ).toBe(false);
  });

  it("closed after due when allow_late=false", () => {
    expect(
      isDeadlineClosed(new Date("2026-07-14T17:00:00.000Z"), due, false),
    ).toBe(true);
  });

  it("open after due when allow_late=true", () => {
    expect(
      isDeadlineClosed(new Date("2026-07-14T17:00:00.000Z"), due, true),
    ).toBe(false);
  });
});

describe("studentCanEditSubmission (D-02)", () => {
  it("allows first submit", () => {
    expect(studentCanEditSubmission(null)).toBe(true);
  });
  it("allows submitted and returned", () => {
    expect(studentCanEditSubmission("submitted")).toBe(true);
    expect(studentCanEditSubmission("returned")).toBe(true);
  });
  it("locks graded", () => {
    expect(studentCanEditSubmission("graded")).toBe(false);
  });
});

describe("canTeacherTransition", () => {
  it("grade from submitted/returned", () => {
    expect(canTeacherTransition("submitted", "grade")).toBe(true);
    expect(canTeacherTransition("returned", "grade")).toBe(true);
    expect(canTeacherTransition("graded", "grade")).toBe(false);
  });
  it("return from graded/submitted", () => {
    expect(canTeacherTransition("graded", "return")).toBe(true);
    expect(canTeacherTransition("submitted", "return")).toBe(true);
  });
});

describe("assertScoreWithinMax", () => {
  it("bounds score", () => {
    expect(assertScoreWithinMax(0, 10)).toBe(true);
    expect(assertScoreWithinMax(10, 10)).toBe(true);
    expect(assertScoreWithinMax(10.5, 10)).toBe(false);
    expect(assertScoreWithinMax(-1, 10)).toBe(false);
  });
});

describe("submitAssignmentSchema", () => {
  const assignmentId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

  it("accepts valid https", () => {
    const r = safeParseSubmitAssignment({
      assignmentId,
      submissionUrl: "https://example.com/a",
      note: "ok",
    });
    expect(r.success).toBe(true);
  });

  it("accepts http", () => {
    const r = safeParseSubmitAssignment({
      assignmentId,
      submissionUrl: "http://example.com/a",
    });
    expect(r.success).toBe(true);
  });

  it("rejects ftp", () => {
    const r = safeParseSubmitAssignment({
      assignmentId,
      submissionUrl: "ftp://example.com/a",
    });
    expect(r.success).toBe(false);
  });

  it("rejects blank url", () => {
    const r = safeParseSubmitAssignment({
      assignmentId,
      submissionUrl: "   ",
    });
    expect(r.success).toBe(false);
  });

  it("rejects url longer than 2048", () => {
    const r = safeParseSubmitAssignment({
      assignmentId,
      submissionUrl: "https://example.com/" + "a".repeat(SUBMISSION_URL_MAX),
    });
    expect(r.success).toBe(false);
  });

  it("rejects note longer than 500", () => {
    const r = safeParseSubmitAssignment({
      assignmentId,
      submissionUrl: "https://example.com/a",
      note: "n".repeat(SUBMISSION_NOTE_MAX + 1),
    });
    expect(r.success).toBe(false);
  });

  it("normalizes empty note to null", () => {
    const r = safeParseSubmitAssignment({
      assignmentId,
      submissionUrl: "https://example.com/a",
      note: "  ",
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.note).toBeNull();
  });
});
