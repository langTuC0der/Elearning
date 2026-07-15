import { z } from "zod";

export const SUBMISSION_URL_MAX = 2048;
export const SUBMISSION_NOTE_MAX = 500;

/** Accept any Postgres-compatible UUID hex form (not only RFC version nibble). */
const uuidSchema = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "ID không hợp lệ.",
  );

const urlSchema = z
  .string()
  .trim()
  .min(1, "Vui lòng dán link bài làm.")
  .max(SUBMISSION_URL_MAX, `Link tối đa ${SUBMISSION_URL_MAX} ký tự.`)
  .refine(
    (value) => /^https?:\/\//i.test(value),
    "Link phải bắt đầu bằng http:// hoặc https://.",
  );

const noteSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (value == null) return null;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine(
    (value) => value == null || value.length <= SUBMISSION_NOTE_MAX,
    `Ghi chú tối đa ${SUBMISSION_NOTE_MAX} ký tự.`,
  );

export const submitAssignmentSchema = z.object({
  assignmentId: uuidSchema,
  submissionUrl: urlSchema,
  note: noteSchema.optional().default(null),
});

export type SubmitAssignmentInput = z.infer<typeof submitAssignmentSchema>;

const feedbackSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (value == null) return null;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine(
    (value) => value == null || value.length <= 10000,
    "Phản hồi quá dài (tối đa 10000 ký tự).",
  );

export const gradeSubmissionSchema = z.object({
  submissionId: uuidSchema,
  score: z.coerce.number().min(0, "Điểm không được âm."),
  feedbackMd: feedbackSchema.optional().default(null),
});

export type GradeSubmissionInput = z.infer<typeof gradeSubmissionSchema>;

export const returnSubmissionSchema = z.object({
  submissionId: uuidSchema,
  feedbackMd: feedbackSchema.optional().default(null),
});

export type ReturnSubmissionInput = z.infer<typeof returnSubmissionSchema>;

export function parseSubmitAssignment(input: unknown): SubmitAssignmentInput {
  return submitAssignmentSchema.parse(input);
}

export function safeParseSubmitAssignment(input: unknown) {
  return submitAssignmentSchema.safeParse(input);
}

export function fieldErrorsFromZod(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
