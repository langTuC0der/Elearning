# Báo cáo chạy SQL runtime qua terminal — 2026-07-15

| Thuộc tính | Giá trị |
|---|---|
| **Thời điểm** | 2026-07-15 ~00:20 (+07) |
| **Cách chạy** | Grok CLI / PowerShell terminal |
| **Docker** | Docker Desktop 4.55.0 · Engine 29.1.3 |
| **Supabase** | Local project `Elearning` · container `supabase_db_Elearning` |

---

## Lệnh đã chạy

```powershell
# Docker + stack
npx supabase start          # already running
npx supabase db reset       # PASS — 4 migrations applied

# SQL suites
Get-Content supabase/tests/01_submission_constraints.sql -Raw |
  docker exec -i supabase_db_Elearning psql -U postgres -d postgres -v ON_ERROR_STOP=1
# EXIT=0

Get-Content supabase/tests/02_rls_matrix.sql -Raw |
  docker exec -i supabase_db_Elearning psql -U postgres -d postgres -v ON_ERROR_STOP=1
# EXIT=0

npm test                    # 38/38 PASS
```

---

## Kết quả

| Suite | Kết quả | Chi tiết |
|---|---|---|
| `db reset` + migrations T01.1–T01.4 | **PASS** | Seed synthetic bỏ qua (auth FK) — đúng thiết kế |
| `01_submission_constraints.sql` | **PASS** | unique, http/https, lengths, upsert ON CONFLICT |
| `02_rls_matrix.sql` | **PASS** | membership helpers, published visibility, ownership, student score forge blocked, notifications |
| Vitest unit+integration | **PASS 38/38** | |

### Notices từ 01

- PASS: duplicate rejected  
- PASS: non-http scheme rejected  
- PASS: blank URL rejected  
- PASS: URL length 2049 rejected  
- PASS: note length 501 rejected  
- T01.2 SQL verification COMPLETED successfully  

### Notices từ 02

- PASS: student/teacher/admin membership helpers  
- PASS: student assignment visibility (published only)  
- PASS: teacher assignment visibility  
- PASS: cross-course teacher isolation  
- PASS: submission ownership isolation  
- PASS: teacher can read course submissions  
- PASS: student cannot set score on insert  
- PASS: notification isolation  
- T01.3 RLS matrix verification COMPLETED successfully  

---

## Sửa trong lúc chạy

Fixture SQL trước đó insert `profiles` không có `auth.users` → FK fail. Đã thêm `test_ensure_auth_user()` dùng `extensions.crypt` / `extensions.gen_salt`.

---

## URLs local

| Service | URL |
|---|---|
| API | http://127.0.0.1:54321 |
| Studio | http://127.0.0.1:54323 |
| DB | postgresql://postgres:postgres@127.0.0.1:54322/postgres |

Keys demo local (standard Supabase local JWT) khớp `.env.example` / `.env.local`.

---

## Kết luận

**Gap #1 (Docker + SQL) đã mở khóa và PASS qua terminal.**  
Tổng quality gates hiện: Vitest 38 + SQL constraints + RLS matrix + E2E smoke (trước đó).
