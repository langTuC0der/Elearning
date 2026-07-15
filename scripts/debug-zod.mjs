import { z } from "zod";

const urlSchema = z
  .string()
  .trim()
  .min(1, "Vui lòng dán link bài làm.")
  .max(2048)
  .refine((value) => /^https?:\/\//i.test(value), "Link phải bắt đầu bằng http:// hoặc https://.");

const noteSchema = z
  .string()
  .max(500)
  .optional()
  .nullable()
  .transform((value) => {
    if (value == null) return null;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  });

const submitAssignmentSchema = z.object({
  assignmentId: z.string().uuid("ID bài tập không hợp lệ."),
  submissionUrl: urlSchema,
  note: noteSchema,
});

const cases = [
  {
    assignmentId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    submissionUrl: "https://example.com/a",
    note: "ok",
  },
  {
    assignmentId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    submissionUrl: "http://example.com/a",
  },
  {
    assignmentId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    submissionUrl: "https://example.com/a",
    note: "  ",
  },
];

for (const c of cases) {
  console.log(JSON.stringify(c), "=>", submitAssignmentSchema.safeParse(c));
}
