import { describe, expect, it } from "vitest";
import { buildGradesCsv, escapeCsvCell } from "@/lib/export/grades-csv";

describe("escapeCsvCell formula injection", () => {
  it("prefixes dangerous formula starters", () => {
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-2+3")).toBe("'-2+3");
    expect(escapeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("quotes cells with commas", () => {
    expect(escapeCsvCell("a,b")).toBe('"a,b"');
  });
});

describe("buildGradesCsv", () => {
  it("includes link column and BOM", () => {
    const csv = buildGradesCsv(
      [
        {
          studentName: "HS A",
          studentEmail: "a@example.local",
          submissionUrl: "https://github.com/a/repo",
          submittedAt: "2026-07-14T10:00:00.000Z",
          status: "submitted",
          isLate: false,
          score: 9,
          feedbackMd: "Tốt",
        },
      ],
      { assignmentTitle: "HW1" },
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Link bài làm");
    expect(csv).toContain("https://github.com/a/repo");
    expect(csv).toContain("HS A");
  });
});
