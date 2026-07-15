"use client";

import { useState, useTransition } from "react";
import { gradeSubmission, returnSubmission } from "@/lib/actions/submissions";
import { Alert, Button, Input, Label, Textarea } from "@/components/ui";

export function GradeForm({
  submissionId,
  maxScore,
  initialScore,
  initialFeedback,
}: {
  submissionId: string;
  maxScore: number;
  initialScore?: number | null;
  initialFeedback?: string | null;
}) {
  const [score, setScore] = useState(
    initialScore != null ? String(initialScore) : "",
  );
  const [feedback, setFeedback] = useState(initialFeedback ?? "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onGrade(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await gradeSubmission({
        submissionId,
        score: Number(score),
        feedbackMd: feedback || null,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSuccess("Đã lưu điểm và gửi thông báo cho học sinh.");
    });
  }

  function onReturn() {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await returnSubmission({
        submissionId,
        feedbackMd: feedback || null,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSuccess("Đã trả bài — học sinh có thể cập nhật link.");
    });
  }

  return (
    <form onSubmit={onGrade} className="space-y-3">
      <div>
        <Label htmlFor={`score-${submissionId}`}>Điểm (0 – {maxScore})</Label>
        <Input
          id={`score-${submissionId}`}
          type="number"
          min={0}
          max={maxScore}
          step="0.25"
          value={score}
          onChange={(e) => setScore(e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor={`fb-${submissionId}`}>Phản hồi Markdown</Label>
        <Textarea
          id={`fb-${submissionId}`}
          rows={4}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Nhận xét cho học sinh…"
        />
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu & Gửi thông báo"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={onReturn}
        >
          Trả lại
        </Button>
      </div>
    </form>
  );
}
