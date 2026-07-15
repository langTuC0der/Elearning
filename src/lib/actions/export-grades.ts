"use server";

import { DomainError } from "@/lib/domain/errors";
import { buildGradesCsv, type GradeExportRow } from "@/lib/export/grades-csv";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/supabase/types";
import { one } from "@/lib/supabase/relations";

export type ExportResult =
  | { ok: true; filename: string; csv: string }
  | { ok: false; message: string };

export async function exportAssignmentGrades(
  assignmentId: string,
): Promise<ExportResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new DomainError("UNAUTHENTICATED");

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    const role = (profile as Profile | null)?.role ?? "student";

    const { data: assignment, error: aErr } = await supabase
      .from("assignments")
      .select("id, title, course_id, max_score")
      .eq("id", assignmentId)
      .maybeSingle();

    if (aErr || !assignment) {
      throw new DomainError("ASSIGNMENT_NOT_FOUND");
    }

    if (role !== "admin") {
      const { data: membership } = await supabase
        .from("course_members")
        .select("role")
        .eq("course_id", assignment.course_id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!membership || membership.role !== "teacher") {
        throw new DomainError("FORBIDDEN");
      }
    }

    const { data: submissions, error: sErr } = await supabase
      .from("submissions")
      .select(
        "submission_url, submitted_at, status, is_late, score, feedback_md, profiles(full_name, email)",
      )
      .eq("assignment_id", assignmentId)
      .order("submitted_at", { ascending: true });

    if (sErr) {
      throw new DomainError("INTERNAL_ERROR", sErr.message);
    }

    const rows: GradeExportRow[] = (submissions ?? []).map(
      (s: {
        submission_url: string;
        submitted_at: string;
        status: string;
        is_late: boolean;
        score: number | null;
        feedback_md: string | null;
        profiles:
          | { full_name: string; email: string | null }
          | { full_name: string; email: string | null }[]
          | null;
      }) => {
        const p = one(s.profiles);
        return {
          studentName: p?.full_name || "Unknown",
          studentEmail: p?.email ?? null,
          submissionUrl: s.submission_url,
          submittedAt: s.submitted_at,
          status: s.status,
          isLate: s.is_late,
          score: s.score,
          feedbackMd: s.feedback_md,
        };
      },
    );

    const csv = buildGradesCsv(rows, { assignmentTitle: assignment.title });
    const safeTitle = String(assignment.title)
      .replace(/[^\w\-]+/g, "_")
      .slice(0, 40);
    return {
      ok: true,
      filename: `grades_${safeTitle || assignmentId}.csv`,
      csv,
    };
  } catch (e) {
    const message =
      e instanceof DomainError
        ? e.message
        : "Không xuất được file điểm.";
    return { ok: false, message };
  }
}
