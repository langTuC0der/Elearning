# E-Learning v1.2 — Link Submission Design

**Date:** 2026-07-14  
**Status:** Approved by project owner (full autonomy grant)  
**Sources:** `task.md`, `docs/decision-log.md` (D-01…D-06), `docs/project-audit.md`, SRS v1.2

## Goal

Ship a greenfield e-learning MVP where Students submit assignment work as a single HTTP(S) URL (+ optional note), Teachers grade/return, and the system enforces integrity at DB (constraints + RLS) and application (domain + server actions).

## Architecture

```
Next.js 15 App Router (React 19, TS strict, Tailwind 4)
  ├── Browser Supabase client (anon key, RLS)
  ├── Server Supabase client (cookie session)
  ├── Server Actions (domain guards + writes)
  └── Shared Zod/domain pure functions
Supabase Postgres
  ├── Schema: profiles, courses, course_members, assignments,
  │           submissions, progress, notifications
  ├── Constraints: UNIQUE(assignment,user), URL/note CHECKs
  └── RLS: role + membership least privilege
```

**No** Supabase Storage for assignment submissions (link-only).

## Core domain rules (frozen)

| ID | Rule |
|---|---|
| D-01 | After `due_at`: `allow_late=false` → reject; `true` → accept + `is_late` |
| D-02 | Student may edit only when status ∈ {submitted, returned}; graded locked |
| D-03 | TIMESTAMPTZ UTC storage; UI Asia/Ho_Chi_Minh |
| D-04 | In-app notifications required; email out of scope |
| D-05 | Greenfield: no legacy file cleanup |
| D-06 | Students cannot see/submit unpublished assignments |

State: `submitted → graded → returned → submitted` (and pre-grade `submitted → submitted`).

## Data integrity (DB)

- `UNIQUE (assignment_id, user_id)`
- `submission_url`: non-blank, `^https?://` after trim, max 2048
- `note`: null or ≤ 500 chars
- Score ≥ 0; app enforces ≤ `max_score`
- RLS on all public domain tables

## Application layers

1. **Domain** (`src/lib/domain`): Zod schemas, pure helpers (`isLate`, transitions, error codes VI messages)
2. **Actions** (`src/lib/actions`): `submitAssignment`, `gradeSubmission`, `returnSubmission`, mark notification read
3. **UI**: Auth shell; Student assignment list/detail/submit; Teacher submissions list/grade; notifications bell

## Auth

Supabase Auth email/password (local). Middleware protects `/(app)/*`. Profile `role` drives nav; **RLS + server actions** are the real authorization boundary.

## Out of scope (this release)

Email, quizzes, YouTube, PPTX/DOCX pipeline, full Admin CRUD, v1.1 regression (blocked on missing SRS).

## Success criteria

- Student can submit/update one link per assignment under business rules
- Teacher can list, open link, grade, return
- Invalid URL/duplicates/locked graded rejected at DB and app
- Lint, typecheck, build, unit tests pass; SQL verification when Docker available
