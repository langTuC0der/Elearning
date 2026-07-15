import { formatDateTimeIct } from "@/lib/domain/rules";

export type GradeExportRow = {
  studentName: string;
  studentEmail: string | null;
  submissionUrl: string;
  submittedAt: string;
  status: string;
  isLate: boolean;
  score: number | null;
  feedbackMd: string | null;
};

/** Prevent CSV formula injection in Excel-compatible viewers. */
export function escapeCsvCell(value: string): string {
  let v = value.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (/^[=+\-@\t\r]/.test(v)) {
    v = `'${v}`;
  }
  if (/[",\n]/.test(v)) {
    v = `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

export function buildGradesCsv(
  rows: GradeExportRow[],
  options?: { assignmentTitle?: string },
): string {
  const header = [
    "Student",
    "Email",
    "Link bài làm",
    "Thời gian nộp (GMT+7)",
    "Status",
    "Nộp trễ",
    "Điểm",
    "Feedback",
  ];

  const lines = [
    header.map(escapeCsvCell).join(","),
    ...rows.map((r) =>
      [
        r.studentName,
        r.studentEmail ?? "",
        r.submissionUrl,
        formatDateTimeIct(r.submittedAt),
        r.status,
        r.isLate ? "yes" : "no",
        r.score == null ? "" : String(r.score),
        r.feedbackMd ?? "",
      ]
        .map((c) => escapeCsvCell(String(c)))
        .join(","),
    ),
  ];

  // UTF-8 BOM for Excel
  const bom = "\uFEFF";
  const titleLine = options?.assignmentTitle
    ? `${escapeCsvCell(`Assignment: ${options.assignmentTitle}`)}\n`
    : "";
  return bom + titleLine + lines.join("\n") + "\n";
}
