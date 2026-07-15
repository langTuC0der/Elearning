# TASK ASSIGNMENT

**Task ID:** T01.2

**Title:** Submission constraints, indexes, and database verification

**Objective:** Enforce all release-critical data-integrity rules for link-only assignment submissions at the PostgreSQL boundary.

**Business Context:** Each Student must have exactly one official submission per Assignment. A submission contains one HTTP(S) URL and an optional note. Invalid, oversized, or duplicate data must be rejected even if application validation is bypassed.

**Current Problem:** The initial schema only checks that `submission_url` is non-blank. It does not enforce uniqueness on `(assignment_id, user_id)`, HTTP(S) scheme, URL length 2048, or note length 500. Reliable conflict upsert is therefore unavailable.

**Scope:**

- Read the existing migration and decision/backlog documentation before editing.
- Add a new forward-only migration; do not rewrite the already accepted initial migration unless a proven migration defect makes that unavoidable.
- Add `UNIQUE (assignment_id, user_id)`.
- Enforce trimmed `http://` or `https://` URL scheme and maximum 2048 characters.
- Enforce optional note maximum 500 characters.
- Review indexes for the expected Student/Teacher access paths and add only justified indexes.
- Handle potential existing duplicate or invalid data explicitly and safely. Do not silently delete or rewrite user data.
- Add repeatable SQL verification covering positive and negative cases.
- Update relevant local verification documentation.

**Out of Scope:**

- RLS policies (T01.3).
- Supabase application clients or generated TypeScript types.
- Server actions, authentication, UI, progress, and notifications.
- Production deployment or remote database mutation.

**Acceptance Criteria:**

1. A second submission for the same assignment/student is rejected by the database.
2. Conflict-based upsert can target the assignment/student pair.
3. Valid `http://` and `https://` links up to 2048 characters are accepted.
4. Blank, non-HTTP(S), and over-2048-character links are rejected.
5. A null note and notes up to 500 characters are accepted; longer notes are rejected.
6. The migration is forward-only, reviewable, and safe when pre-existing invalid/duplicate rows exist; it must fail clearly or use a documented non-destructive remediation strategy.
7. Clean reset and database lint pass when the environment supports Supabase local.
8. Existing lint, TypeScript check, and production build still pass.

**Required Tests:**

- SQL positive cases at exact and near-boundary lengths.
- SQL negative cases for duplicate rows, invalid schemes, whitespace-only URL, URL length 2049, and note length 501.
- Verify `ON CONFLICT (assignment_id, user_id)` behavior.
- `npx.cmd supabase db reset` and `npx.cmd supabase db lint` if Docker/local Supabase is available.
- `npm.cmd run lint`.
- `npx.cmd tsc --noEmit`.
- `npm.cmd run build`.

**UX/UI Requirements:** Not applicable. Do not modify UI for this task.

**Constraints:**

- Do not expose, log, or commit secrets.
- Do not mutate a remote or production Supabase project.
- Do not delete tests or bypass lint/type checking.
- Preserve the link-only model and do not add assignment Storage/upload behavior.
- Keep changes tightly scoped to this task.

**Relevant Files/Modules:**

- `supabase/migrations/20260714000001_init_schema.sql`
- `supabase/migrations/` for the new migration
- `docs/decision-log.md`
- `docs/local-supabase-verification.md`
- `docs/project-audit.md`
- `docs/master-task-list.md`
- `task.md`

**Definition of Done:** Every acceptance criterion has technical evidence; required available commands pass; changed files are self-reviewed; remaining limitations and risks are reported honestly.

## Instructions for Grok

1. Use the `superpowers` plugin and applicable skills, especially systematic planning, test-driven development, and verification-before-completion.
2. Read related code and documentation before editing.
3. Do not change outside task scope without a necessary, documented reason.
4. Do not break existing functionality.
5. Do not omit error handling or migration safety.
6. Do not hardcode secrets.
7. Do not remove tests to make checks pass.
8. Do not hide lint or type errors.
9. Add or update appropriate repeatable tests/verification.
10. Self-review the actual diff before reporting.
11. Report uncertainty or incomplete verification honestly.

## Required Completion Report

Report all of the following:

- Summary.
- Root cause/current integrity gap.
- Implementation approach and migration-safety strategy.
- Files changed.
- Key changes.
- Tests added or updated.
- Commands executed and exact results.
- Build/lint/type-check results.
- Known limitations.
- Remaining risks.
- Acceptance-criteria checklist.
- Self-assessment.
- Areas requiring special PM review.

Do not respond with only `Done`, `Fixed`, or an unsupported completion claim.
