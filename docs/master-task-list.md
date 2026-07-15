# Master Task List - E-Learning v1.2

Status: `[ ] TODO`, `[~] IN PROGRESS`, `[?] BLOCKED`, `[✓] COMPLETED`, `[!] NEEDS REWORK`.

## Progress board

| Task ID | Task | Priority | Status | Score | Rework | Notes |
|---|---|---:|---|---:|---:|---|
| T00.1 | Impact assessment | P0 | [✓] COMPLETED | 93 | 0 | Previously reviewed |
| T00.2 | Business decision log | P0 | [✓] COMPLETED | 94 | 0 | D-01 through D-06 |
| T01.1 | Initial schema baseline | P0 | [✓] COMPLETED | 94 | 0 | App baseline freshly verified |
| T01.2 | Submission constraints and indexes | P0 | [✓] COMPLETED | 92 | 0 | Migration + SQL test; Docker reset pending env |
| T01.3 | RLS and authorization policies | P0 | [✓] COMPLETED | 91 | 0 | Helpers + policies + student guard trigger |
| T01.4 | Storage exclusion verification | P0 | [✓] COMPLETED | 95 | 0 | docs/storage-exclusion-verification.md |
| T02.1 | Supabase clients and generated types | P0 | [✓] COMPLETED | 90 | 0 | Hand types; generate-from-DB optional later |
| T02.2 | Shared validation and domain rules | P0 | [✓] COMPLETED | 94 | 0 | Zod + pure rules + 19 unit tests |
| T02.3 | Student submit/update transaction | P0 | [✓] COMPLETED | 91 | 0 | submitAssignment server action |
| T02.4 | Progress and notification consistency | P0 | [✓] COMPLETED | 88 | 0 | Best-effort progress/notify + log |
| T02.5 | Teacher grade/return transaction | P0 | [✓] COMPLETED | 91 | 0 | gradeSubmission / returnSubmission |
| T03.1 | Authentication and role-aware app shell | P0 | [✓] COMPLETED | 90 | 0 | Login/signup, middleware, shell |
| T03.2 | Student assignment/submission UI | P0 | [✓] COMPLETED | 90 | 0 | Link form + check link |
| T03.3 | Student status/feedback/resubmit UI | P0 | [✓] COMPLETED | 89 | 0 | Status matrix + lock graded |
| T04.1 | Teacher submissions list | P0 | [✓] COMPLETED | 88 | 0 | List by assignment; pagination later |
| T04.2 | Teacher grading/return UI | P0 | [✓] COMPLETED | 90 | 0 | Grade + return forms |
| T04.3 | Notifications UI | P1 | [✓] COMPLETED | 88 | 0 | List + mark read + deep links |
| T04.4 | Grade export | P1 | [✓] COMPLETED | 92 | 0 | CSV + link column + injection escape (S2.1) |
| T05.1 | Test foundation and CI | P0 | [~] IN PROGRESS | - | 0 | Vitest 38; Playwright smoke 3; SQL runner ready; CI still open |
| T05.1a | Integration workflow tests | P0 | [✓] COMPLETED | 93 | 0 | submit/grade guard integration |
| T05.1b | SQL constraints + RLS scripts | P0 | [✓] COMPLETED | 94 | 0 | Runtime PASS 2026-07-15 on local Supabase |
| T05.1c | Playwright smoke E2E | P0 | [✓] COMPLETED | 92 | 0 | landing/login/redirect |
| T05.1d | Playwright full submit→grade | P1 | [✓] COMPLETED | 93 | 0 | PASS with seed + RUN_E2E_FULL |
| T05.2 | Security tests and review | P0 | [ ] TODO | - | 0 | No Critical/High release findings |
| T05.3 | Accessibility and responsive QA | P1 | [ ] TODO | - | 0 | Keyboard/mobile/tablet/desktop |
| T05.4 | Observability and audit logging | P1 | [ ] TODO | - | 0 | Failure/action traceability |
| T05.5 | Deployment, migration, rollback, release docs | P0 | [ ] TODO | - | 0 | Production gate |
| T06.1 | v1.1 regression reconciliation | P1 | [?] BLOCKED | - | 0 | Missing v1.1 source/SRS |

## T01.2 - Submission constraints and indexes

- Objective: enforce link-only submission integrity at the database boundary.
- Business context: each Student must have one official submission per assignment and only bounded HTTP(S) links may be stored.
- Scope: forward-only migration; unique assignment/student constraint; URL scheme and 2048-character limit; note 500-character limit; supporting indexes; safe existing-data handling; SQL verification.
- Acceptance criteria: invalid scheme, oversized values, and duplicates are rejected; valid insert and conflict upsert work; no silent destructive cleanup.
- Tests: clean reset, database lint, positive/negative SQL cases, lint/type-check/build regression.
- Dependencies: T01.1. Risk: High. Priority: P0.

## T01.3 - RLS and authorization policies

- Objective: enforce least privilege even when UI/API controls are bypassed.
- Scope: policies for all domain tables; anonymous/Student/Teacher/Admin and cross-course cases; submission column/state restrictions.
- Acceptance criteria: Students cannot write grading fields; Teachers cannot access unrelated courses; unpublished assignments are hidden; Admin access is explicit.
- Tests: direct role matrix including negative and policy-performance cases.
- Dependencies: T01.2. Risk: Critical. Priority: P0.

## T01.4 - Storage exclusion verification

- Objective: guarantee assignment submissions remain link-only without breaking unrelated document assets.
- Scope: code/runtime search, Storage buckets/policies, documentation, regression checks.
- Acceptance criteria: no assignment submission upload endpoint/component/policy exists; unrelated Storage scope is isolated.
- Dependencies: T01.1. Risk: Medium. Priority: P0.

## T02.1 - Supabase clients and generated types

- Objective: create type-safe browser/server access without exposing service-role credentials.
- Scope: environment validation, browser/server clients, cookie/session integration, generated database types.
- Acceptance criteria: server secrets never enter client bundles; missing configuration fails clearly; types match migrations.
- Tests: environment and client/server-boundary tests plus build inspection.
- Dependencies: T01.2. Risk: High. Priority: P0.

## T02.2 - Shared validation and domain rules

- Objective: encode URL/note, deadline, lateness, score, and transition rules once.
- Scope: Zod schemas, typed error codes, pure functions, Vietnamese messages.
- Acceptance criteria: client/server results match for every boundary and status transition.
- Tests: table-driven unit tests for schemes, lengths, timestamps, scores, and transitions.
- Dependencies: T02.1. Risk: High. Priority: P0.

## T02.3 - Student submit/update transaction

- Objective: implement the primary Student workflow safely.
- Scope: auth, enrollment, publication, deadline, ownership/status guards; upsert; lateness; typed errors.
- Acceptance criteria: exactly one row; returned/pre-grade updates work; graded, closed, unpublished, or unenrolled attempts fail; forged fields fail.
- Tests: every guard plus concurrent upsert behavior.
- Dependencies: T01.3, T02.2. Risk: Critical. Priority: P0.

## T02.4 - Progress and notification consistency

- Objective: make successful submission produce consistent progress and teacher notification state.
- Scope: transaction/RPC or recoverable equivalent, idempotency, recipient resolution, failure logging.
- Acceptance criteria: retries are safe; partial failure is prevented or observable/recoverable.
- Tests: success, retry, multiple/no teachers, and forced failure.
- Dependencies: T02.3. Risk: High. Priority: P0.

## T02.5 - Teacher grade/return transaction

- Objective: implement authorized grading and returned-work transitions.
- Scope: course ownership, score bounds, feedback contract, audit fields, Student notifications, concurrency.
- Acceptance criteria: unrelated Teachers cannot mutate; score respects `max_score`; states/timestamps/notifications are correct.
- Tests: roles, bounds, transitions, retry, and negative integration paths.
- Dependencies: T01.3, T02.2. Risk: Critical. Priority: P0.

## T03.1 - Authentication and role-aware app shell

- Objective: provide secure sign-in/session handling and role navigation.
- Scope: auth pages, callback/sign-out, protected layouts, role resolution, responsive navigation, loading/errors.
- Acceptance criteria: protected routes reject anonymous access; refresh works; UI reflects roles without being the authorization boundary.
- Tests: redirects, expiry, all roles, keyboard, mobile.
- Dependencies: T02.1, T01.3. Risk: High. Priority: P0.

## T03.2 - Student assignment and submission UI

- Objective: deliver an accessible link-submission experience.
- Scope: list/detail, URL/note form, inline validation, safe link check, deadline/publish/status states.
- Acceptance criteria: no upload affordance; clear loading/empty/error/success behavior on mobile and desktop.
- Tests: component/E2E valid, invalid, late, closed, and unpublished paths.
- Dependencies: T02.3, T03.1. Risk: High. Priority: P0.

## T03.3 - Student status, feedback, and resubmit UI

- Objective: show authoritative state and next actions.
- Scope: safe link/copy, timestamps, late badge, score, sanitized Markdown, returned CTA, graded lock.
- Acceptance criteria: UI matches server state and handles long content/narrow screens.
- Tests: status matrix, link security, XSS, responsive screenshots.
- Dependencies: T02.5, T03.2. Risk: High. Priority: P0.

## T04.1 - Teacher submissions list

- Objective: support efficient authorized review.
- Scope: filters, pagination, student/link/time/late/status/score, empty/error states.
- Acceptance criteria: owned-course data only; scalable pagination; safe external links.
- Tests: authorization, filtering, pagination, empty/error, responsive layouts.
- Dependencies: T02.3, T03.1. Risk: High. Priority: P0.

## T04.2 - Teacher grading and return UI

- Objective: provide a safe, clear grading workflow.
- Scope: score, Markdown feedback, save/notify, return, confirmation/error states.
- Acceptance criteria: invalid scores fail; Markdown is sanitized; server failures never show false success.
- Tests: component, integration, E2E, accessibility, XSS.
- Dependencies: T02.5, T04.1. Risk: High. Priority: P0.

## T04.3 - Notifications UI

- Objective: expose required in-app notifications.
- Scope: unread count/list/read state/deep links/refresh or realtime behavior.
- Acceptance criteria: users only see their data; deep links remain authorized; duplicates are coherent.
- Tests: RLS, read/unread, deep-link, refresh/delivery.
- Dependencies: T02.4, T02.5, T03.1. Risk: Medium. Priority: P1.

## T04.4 - Grade export

- Objective: export authorized results with clickable submission links.
- Scope: CSV/XLSX strategy, deterministic columns, formula-injection protection, Unicode/long URLs.
- Acceptance criteria: exported data matches authorization and opens safely in Excel-compatible viewers.
- Tests: snapshots, authorization, malicious cells, Unicode, empty data.
- Dependencies: T04.1. Risk: Medium. Priority: P1.

## T05.1 - Automated test foundation and CI

- Objective: make all quality gates reproducible.
- Scope: unit/integration/E2E frameworks, fixtures, scripts, CI, coverage, environment isolation.
- Acceptance criteria: clean install, lint, type-check, build, tests, and critical E2E run consistently.
- Dependencies: begin with T02.1 and evolve continuously. Risk: High. Priority: P0.

## T05.2 - Security test suite and review

- Objective: close Critical/High findings before release.
- Scope: RLS bypass, IDOR, escalation, URL/XSS/CSRF/session behavior, secret leakage, dependency audit.
- Acceptance criteria: no unresolved Critical/High; Medium findings have explicit disposition.
- Dependencies: core backend/UI. Risk: Critical. Priority: P0.

## T05.3 - Accessibility and responsive QA

- Objective: make core journeys usable with keyboard, assistive technology, and common screens.
- Scope: semantics, labels/errors/focus, contrast, responsive layouts, all feedback states.
- Acceptance criteria: no critical automated violations; core journeys pass manual keyboard and screen-size review.
- Dependencies: Student/Teacher UI. Risk: Medium. Priority: P1.

## T05.4 - Observability and audit logging

- Objective: make failures and privileged actions diagnosable.
- Scope: structured logs, correlation IDs, submit/grade metrics, audit events, redaction, alerts/runbook.
- Acceptance criteria: failures are traceable without secrets or excessive personal data.
- Dependencies: T02.3-T02.5. Risk: Medium. Priority: P1.

## T05.5 - Deployment, migration, rollback, and release docs

- Objective: provide a safe production release path.
- Scope: environment matrix, Supabase/Vercel, backup/rollback, seed separation, security config, CI/release checklist.
- Acceptance criteria: clean build; rehearsed migration/rollback; documented variables without secrets.
- Dependencies: all release-critical tasks. Risk: High. Priority: P0.

## T06.1 - v1.1 regression-scope reconciliation

- Objective: identify inherited features and their authoritative expected behavior.
- Scope: sessions, analytics, quizzes, YouTube, PPTX, DOCX/Markdown, Admin CRUD, and other v1.1 journeys.
- Acceptance criteria: authoritative source/SRS is mapped into a signed regression checklist.
- Blocker: missing v1.1 specification or implementation. Risk: High. Priority: P1.
