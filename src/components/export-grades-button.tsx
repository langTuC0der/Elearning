"use client";

import { useState, useTransition } from "react";
import { exportAssignmentGrades } from "@/lib/actions/export-grades";
import { Alert, Button } from "@/components/ui";

export function ExportGradesButton({ assignmentId }: { assignmentId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onExport() {
    setError(null);
    start(async () => {
      const result = await exportAssignmentGrades(assignmentId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const blob = new Blob([result.csv], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant="secondary" disabled={pending} onClick={onExport}>
        {pending ? "Đang xuất…" : "Xuất điểm (CSV)"}
      </Button>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  );
}
