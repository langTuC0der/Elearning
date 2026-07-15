# Local Supabase verification

Short runbook to boot local Supabase and prove schema + T01.2 constraints.

## Prerequisites

| Tool | Notes |
|------|--------|
| **Docker Desktop** | Must be **running** (daemon). CLI alone is not enough. |
| **Node.js / npx** | Project uses `npx supabase` (CLI package not required on PATH). |
| **Windows** | Analytics may warn about Docker TCP `localhost:2375` — safe to ignore for schema checks. |

Verified with (historical T01.1):

- Docker Server **29.1.3**
- Supabase CLI via `npx` **2.109.1**
- Postgres major **17** (`supabase/config.toml` → `[db].major_version`)

## Migrations

```
supabase/migrations/
  20260714000001_init_schema.sql              # T01.1 greenfield schema
  20260714000002_submission_constraints.sql   # T01.2 UNIQUE + URL/note CHECKs
  20260714000003_rls_policies.sql             # T01.3 RLS
  20260714000004_auth_profile_trigger.sql     # Auth → profiles trigger
```

`[db.seed]` is **disabled** in `config.toml` because synthetic seed already lives inside the init migration. There is no `supabase/seed.sql`.

## Commands

```powershell
# From repo root

# 0) Ensure Docker daemon is up
docker info

# 1) Start stack
npx supabase start

# 2) Apply migrations from empty DB
npx supabase db reset

# 3) Lint
npx supabase db lint

# 4) T01.2 SQL verification script
Get-Content supabase/tests/01_submission_constraints.sql -Raw |
  docker exec -i supabase_db_Elearning psql -U postgres -d postgres

# 5) Status / keys → copy into .env.local
npx supabase status
```

## T01.2 acceptance probes (manual)

```sql
-- Duplicate pair must fail
-- Invalid scheme ftp:// must fail
-- URL length 2049 must fail
-- Note length 501 must fail
-- ON CONFLICT (assignment_id, user_id) upsert must succeed
```

See `supabase/tests/01_submission_constraints.sql` for automated positive/negative cases.

## App env

```powershell
cp .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY from status
npm run dev
```

Default local demo JWT placeholders in docs are the standard Supabase local keys (not production secrets).

## Known notices (not failures)

| Notice | Meaning |
|--------|---------|
| `profiles → auth.users FK present; skipping profile/member seed` | On full Supabase local, FK to `auth.users` blocks synthetic profile UUIDs. Use Auth sign-up (creates profile via trigger) then add `course_members` manually. |
| Docker pipe not found | Docker Desktop not running — cannot `db reset` until daemon is up. |
| `migration list` → `LegacyProjectNotLinkedError` | Local-only project; remote link not required for `db reset`. |

## Stop

```powershell
npx supabase stop
```
