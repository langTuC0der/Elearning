# E-Learning Link-Submission MVP Implementation Plan

> **For agentic workers:** Execute task-by-task. Owner granted full autonomy — no approval gates.

**Goal:** Production-shaped MVP for link-only assignment submissions (Student + Teacher + Admin role shell).

**Architecture:** Next.js 15 App Router + Supabase Auth/Postgres/RLS + shared Zod domain + server actions.

**Tech Stack:** Next.js 15.5, React 19, TypeScript, Tailwind 4, Supabase JS SSR, Zod, Vitest.

## Global Constraints

- Link-only submissions — never add assignment Storage upload
- Vietnamese user-facing error messages
- No secrets in git; service role server-only
- Forward-only migrations; fail clearly on bad pre-existing data
- Decisions D-01…D-06 are source of truth

## File map

| Path | Responsibility |
|---|---|
| `supabase/migrations/20260714000002_submission_constraints.sql` | UNIQUE, URL/note CHECKs, indexes |
| `supabase/migrations/20260714000003_rls_policies.sql` | RLS + helper functions |
| `supabase/tests/01_submission_constraints.sql` | SQL positive/negative verification |
| `src/lib/supabase/*` | Browser/server clients, types, env |
| `src/lib/domain/*` | Zod, rules, errors, time helpers |
| `src/lib/actions/*` | submit / grade / return / notifications |
| `src/middleware.ts` | Session refresh + route protection |
| `src/app/(auth)/login` | Sign-in |
| `src/app/(app)/**` | Role-aware app shell + pages |
| `src/components/**` | UI components |
| `tests/unit/**` | Vitest domain tests |

### Task 1: T01.2 Constraints migration + SQL tests

**Files:** migration `…0002…`, `supabase/tests/01_submission_constraints.sql`, docs updates

- [ ] Migration: preflight violation checks → UNIQUE → URL/note CHECKs → indexes
- [ ] SQL tests: valid/invalid URL, lengths, duplicate, ON CONFLICT upsert
- [ ] `supabase db reset` + lint when Docker up; npm lint/tsc/build

### Task 2: T01.3 RLS

**Files:** migration `…0003…`

- [ ] Enable RLS all tables
- [ ] Helper: `is_admin()`, `is_course_teacher(course_id)`, `is_course_student(course_id)`
- [ ] Policies per role matrix (decision log + master list)
- [ ] Student cannot update grading columns (trigger or column-level WITH CHECK pattern)

### Task 3: T01.4 Storage exclusion

- [ ] Grep confirm no submission upload; doc verification note

### Task 4: T02 foundation

- [ ] Install `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `vitest`
- [ ] Env validation, clients, hand-written DB types aligned to schema
- [ ] Domain validation + unit tests

### Task 5: T02 server actions

- [ ] `submitAssignment` with guard order from decision log §3
- [ ] Progress + notification on submit
- [ ] `gradeSubmission` / `returnSubmission` + student notifications

### Task 6: T03–T04 UI

- [ ] Login, middleware, app layout nav by role
- [ ] Student: courses → assignments → submit form → status
- [ ] Teacher: assignment submissions → grade/return
- [ ] Notifications list

### Task 7: Verification + report

- [ ] lint, tsc, build, vitest
- [ ] Update `bao_cao_task.md`, master-task-list status
