# Project Audit - E-Learning v1.2

Audit date: 2026-07-14

## Executive finding

The repository is a healthy greenfield scaffold, not a functional e-learning product. Next.js lint, strict TypeScript checking, and production build pass, but authentication, RLS, application services, Student/Teacher workflows, product UI, and automated tests are absent.

Final audit verdict: `NOT PRODUCTION READY`.

## Business understanding

### Roles

- Student: view published assignments for enrolled courses, submit or update their own work link, and view status, score, and feedback.
- Teacher: review submissions for courses they teach, grade work, provide Markdown feedback, and return work for resubmission.
- Admin: full application access subject to explicit server authorization and database policies.

### Core workflow

1. A teacher publishes an assignment with a deadline, late-submission rule, and maximum score.
2. An enrolled student submits one HTTP(S) URL and an optional note.
3. The system keeps one official submission per assignment/student, calculates lateness, completes progress, and notifies the teacher.
4. The teacher grades or returns the submission.
5. Returned work may be resubmitted; graded work is locked from student edits.

State model: `submitted -> graded -> returned -> submitted`. A pre-grade update remains `submitted`.

Confirmed decisions: reject late work when `allow_late=false`; store UTC and present Asia/Ho_Chi_Minh time; require in-app notifications; hide unpublished assignments from students; keep assignment submissions link-only without Storage upload.

`ASSUMPTION`: the complete v1.1 specification is unavailable. Requirements for inherited sessions, quizzes, analytics, YouTube, PPTX, DOCX generation, and broad Admin CRUD are not confirmed facts and remain regression/discovery scope.

## Current architecture

- Next.js 15.5 App Router, React 19, TypeScript strict, Tailwind CSS 4.
- Supabase Postgres/Auth/RLS is the intended backend; Vercel is the documented deployment target.
- Application code currently contains only `src/app/layout.tsx` and a static `src/app/page.tsx` landing page.
- The initial migration defines `profiles`, `courses`, `course_members`, `assignments`, `submissions`, `progress`, and `notifications` plus enums, indexes, triggers, and synthetic seed behavior.
- No application domain/service/data-access layer exists. Most intended enforcement is deferred to future constraints, RLS, and server actions.

## Module status

| Module | Status |
|---|---|
| App shell/landing page | Baseline only |
| Supabase schema | Partial |
| Auth/session management | Missing |
| Role/permission enforcement | Missing - critical |
| Course/enrollment | Schema only |
| Assignment management | Schema only |
| Student submission | Missing |
| Teacher grading/return | Missing |
| Progress/notifications | Schema only |
| Export/analytics | Missing |
| Automated tests and CI | Missing |
| Deployment/runbook | Partial README only |

## Baseline verification

Verified on 2026-07-14:

- Node.js `v22.20.0`; npm `10.9.3`.
- `npm.cmd run lint`: pass.
- `npx.cmd tsc --noEmit`: pass.
- `npm.cmd run build`: pass; static `/` and `/_not-found` routes generated.
- No automated test command is defined; effective automated coverage is 0%.
- Fresh Supabase CLI checks could not run in the Codex sandbox because `npx` attempted to write to a host npm cache outside the writable workspace. Prior project documentation reports successful local reset/lint, but that is not fresh independent evidence.

## Critical and high-risk findings

1. RLS is not enabled or defined for application tables. This is release-blocking if the schema is exposed through Supabase.
2. `submissions` lacks required uniqueness on `(assignment_id, user_id)`, allowing duplicate official submissions.
3. URL scheme/length and note length are not enforced at the database or application boundary.
4. No server workflow enforces authentication, enrollment, publication, deadline, ownership, score bounds, or state transitions.
5. No usable Student or Teacher product workflow exists.
6. No automated tests verify authorization, data integrity, or business behavior.

## Additional risks and technical debt

- Score is non-negative but not bounded by the assignment's `max_score`.
- Progress and notifications lack an atomic/outbox design, risking partial state later.
- Synthetic seed data is embedded in the schema migration, complicating production migration review.
- Local Auth permits six-character passwords; production policy needs explicit hardening.
- Markdown sanitization, security headers, audit logging, observability, and CI quality gates are absent.
- Future teacher lists require pagination/filtering and efficient RLS/index design.
- The project is inside a broader parent Git worktree; commit/change isolation requires care.
- Terminal rendering showed encoding artifacts in existing documents; UTF-8 consistency should be verified before release.

## UX/UI and accessibility

The current page is a developer-facing baseline notice, not a product UI. Navigation, dashboards, forms, tables, loading/empty/error/success states, and responsive role workflows do not exist. `lang="vi"` is correctly set, but accessibility of real journeys cannot yet be evaluated.

## Required test strategy

- SQL constraint and RLS tests across anonymous, Student, Teacher, Admin, and cross-course access.
- Unit tests for validation, deadlines, lateness, score rules, and state transitions.
- Integration tests for submit/upsert, progress, notifications, grading, return, and resubmission.
- E2E tests for primary role journeys and negative paths.
- Responsive, keyboard, accessibility, XSS, URL-safety, and export-injection checks.

## Roadmap

1. Secure database integrity with constraints, indexes, RLS, and direct SQL tests.
2. Add Supabase clients/types, auth/session handling, shared domain validation, and test tooling.
3. Implement Student submission with consistent progress/notification behavior.
4. Implement Teacher review, grading, and return behavior.
5. Build role-aware, responsive product UI.
6. Add security/accessibility review, CI, observability, deployment, and rollback documentation.
7. Reconcile inherited v1.1 scope when authoritative requirements or source become available.
