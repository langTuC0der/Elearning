# Release runbook — E-Learning v1.2 (link-only)

## Stack

- Next.js 15 (App Router) → Vercel
- Supabase (Postgres, Auth, RLS)
- No assignment submission Storage

## Environment

| Variable | Where | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Client + server | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + server | RLS-scoped |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Never expose to browser |
| `NEXT_PUBLIC_SITE_URL` | Client | Auth redirect base |

Copy from `.env.example`. Never commit `.env.local`.

## Local bring-up

```powershell
# Docker Desktop running
npx supabase start
npx supabase db reset
npx supabase status   # fill .env.local

npm install
npm run dev           # http://localhost:3000

# Optional demo users
npm run seed:e2e
```

## Migration order

1. `20260714000001_init_schema.sql`
2. `20260714000002_submission_constraints.sql`
3. `20260714000003_rls_policies.sql`
4. `20260714000004_auth_profile_trigger.sql`
5. `20260715000005_audit_events.sql`

Forward-only. Preflight on constraints fails clearly if bad data exists.

## Production checklist

- [ ] Backup Supabase DB snapshot
- [ ] `supabase db push` (or CI migration) on staging first
- [ ] Verify RLS with role matrix SQL (`supabase/tests/02_rls_matrix.sql` adapted)
- [ ] `npm run verify` green
- [ ] Smoke: login, student submit link, teacher grade, export CSV
- [ ] Confirm no submission Storage buckets
- [ ] Auth password policy hardened vs local 6-char

## Rollback

- **App:** redeploy previous Vercel deployment
- **DB:** restore snapshot taken before migration; do not reverse-edit applied migrations in place
- **Local:** `npx supabase db reset`

## Observability

- `audit_events` table: submit / grade / return
- Server logs: `[progress]`, `[notifications]`, `[audit]`, `[action]` prefixes
- No secrets in logs

## Quality gates

```powershell
npm run lint
npm run typecheck
npm run test
npm run test:e2e:smoke
npm run test:sql    # requires Docker + supabase
npm run build
```
