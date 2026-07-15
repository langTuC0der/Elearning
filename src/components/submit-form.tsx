"use client";

import { useState, useTransition } from "react";
import { submitAssignment } from "@/lib/actions/submissions";
import { SUBMISSION_NOTE_MAX, SUBMISSION_URL_MAX } from "@/lib/domain/validation";
import { Alert, Button, Input, Label, Textarea } from "@/components/ui";

export function SubmitForm({
  assignmentId,
  initialUrl = "",
  initialNote = "",
  locked = false,
  lockReason,
  ctaLabel = "Nộp bài",
}: {
  assignmentId: string;
  initialUrl?: string;
  initialNote?: string | null;
  locked?: boolean;
  lockReason?: string;
  ctaLabel?: string;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [note, setNote] = useState(initialNote ?? "");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function openLinkCheck() {
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      setError("Link phải bắt đầu bằng http:// hoặc https:// trước khi kiểm tra.");
      return;
    }
    window.open(trimmed, "_blank", "noopener,noreferrer");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await submitAssignment({
        assignmentId,
        submissionUrl: url,
        note: note || null,
      });

      if (!result.ok) {
        setError(result.message);
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        return;
      }

      setSuccess("Đã nộp link bài làm thành công.");
    });
  }

  if (locked) {
    return (
      <Alert tone="info">
        {lockReason || "Bạn không thể nộp hoặc cập nhật link cho bài tập này."}
      </Alert>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="submissionUrl">Dán link bài làm (GitHub, Replit, Drive…)</Label>
        <Input
          id="submissionUrl"
          name="submissionUrl"
          type="url"
          inputMode="url"
          placeholder="https://github.com/username/repo"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          maxLength={SUBMISSION_URL_MAX}
          required
          aria-invalid={Boolean(fieldErrors.submissionUrl)}
          aria-describedby={fieldErrors.submissionUrl ? "url-error" : undefined}
        />
        {fieldErrors.submissionUrl ? (
          <p id="url-error" className="mt-1 text-xs text-rose-600">
            {fieldErrors.submissionUrl}
          </p>
        ) : (
          <p className="mt-1 text-xs text-zinc-500">
            Bắt buộc http(s), tối đa {SUBMISSION_URL_MAX} ký tự. Không upload file.
            Gợi ý: GitHub, Replit, Drive, CodeSandbox…
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="note">Ghi chú (tuỳ chọn)</Label>
        <Textarea
          id="note"
          name="note"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={SUBMISSION_NOTE_MAX}
          placeholder="Mô tả ngắn về bài làm…"
          aria-invalid={Boolean(fieldErrors.note)}
        />
        {fieldErrors.note ? (
          <p className="mt-1 text-xs text-rose-600">{fieldErrors.note}</p>
        ) : (
          <p className="mt-1 text-xs text-zinc-500">
            {note.length}/{SUBMISSION_NOTE_MAX}
          </p>
        )}
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu…" : ctaLabel}
        </Button>
        <Button type="button" variant="secondary" onClick={openLinkCheck}>
          Kiểm tra link
        </Button>
      </div>
    </form>
  );
}
