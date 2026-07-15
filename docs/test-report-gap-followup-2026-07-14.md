# Báo cáo follow-up gap kiểm thử — 2026-07-14

| Thuộc tính | Giá trị |
|---|---|
| **Thời điểm** | 2026-07-14 ~22:08 (+07) |
| **Phạm vi** | Gap ưu tiên sau `docs/test-report-2026-07-14.md` |
| **Agent** | Grok CLI |

---

## 1. Trạng thái gap

| # | Gap | Trạng thái | Evidence |
|---|---|---|---|
| 1 | Docker + `db reset` + SQL constraints | **BLOCKED (môi trường)** | Docker Desktop service `Stopped`; không mở được `com.docker.service` (cần quyền admin). Script sẵn: `npm run test:sql` |
| 2 | Integration tests server-action domain | **DONE** | `tests/integration/submit-workflow.test.ts` — **19 tests PASS**; workflow thuần trong `src/lib/domain/workflow.ts` được server actions dùng lại |
| 3a | RLS matrix SQL | **DONE (script)** / **chưa chạy runtime** | `supabase/tests/02_rls_matrix.sql` + runner `scripts/run-sql-tests.ps1` |
| 3b | E2E Student → Teacher | **PARTIAL** | Smoke **3/3 PASS**; full journey spec sẵn (`e2e/submit-grade.spec.ts`) cần `RUN_E2E_FULL=1` + seed + Supabase |
| 4 | Không `npm audit fix --force` | **TUÂN THỦ** | Không chạy force fix; 2 moderate postcss/next vẫn ghi nhận |

---

## 2. Kết quả lệnh đã chạy

| Lệnh | Kết quả |
|---|---|
| `npm run test` (unit + integration) | **38/38 PASS** |
| `npm run typecheck` | **PASS** |
| `npm run test:e2e:smoke` | **3/3 PASS** (~15s) |
| `Start-Service com.docker.service` | **FAIL** — *Cannot open service* (permission) |
| `npm run test:sql` | **NOT RUN** — Docker daemon down |

### E2E smoke chi tiết

1. Landing page product pitch — PASS  
2. Login page sign-in/sign-up forms — PASS  
3. Anonymous `/dashboard` → redirect `/login` — PASS  

Full journey **skipped** (đúng thiết kế khi `RUN_E2E_FULL` chưa bật).

---

## 3. Artifacts mới

| Path | Mục đích |
|---|---|
| `src/lib/domain/workflow.ts` | Guard submit/grade/return pure + payload builders |
| `tests/integration/submit-workflow.test.ts` | Integration domain (guard order, state story) |
| `supabase/tests/02_rls_matrix.sql` | RLS helpers + visibility/ownership matrix |
| `scripts/run-sql-tests.ps1` | `start` → `reset` → `lint` → SQL suites |
| `scripts/wait-docker.ps1` | Chờ daemon |
| `scripts/seed-e2e.mjs` | Seed Auth + course/assignment cho full E2E |
| `e2e/smoke.spec.ts` | Smoke luôn chạy |
| `e2e/submit-grade.spec.ts` | Full submit→grade (opt-in) |
| `playwright.config.ts` | Playwright + webServer `npm run dev` |

### npm scripts

```json
"test:e2e", "test:e2e:smoke", "test:sql", "seed:e2e"
```

---

## 4. Cách mở khóa SQL + full E2E (trên máy bạn)

```powershell
# 1) Mở Docker Desktop bằng quyền user (hoặc Admin nếu service bị khóa)
#    Đợi whale icon Ready

# 2) SQL suites
npm run test:sql

# 3) Copy keys từ status vào .env.local
npx supabase status

# 4) Seed E2E users
npm run seed:e2e

# 5) Full E2E
$env:RUN_E2E_FULL="1"
$env:E2E_STUDENT_EMAIL="student.e2e@example.local"
$env:E2E_TEACHER_EMAIL="teacher.e2e@example.local"
$env:E2E_STUDENT_PASSWORD="password123"
$env:E2E_TEACHER_PASSWORD="password123"
# optional: $env:E2E_ASSIGNMENT_ID="e2e00000-0000-4000-8000-000000000002"
npm run test:e2e
```

---

## 5. Điểm chất lượng cập nhật (ước lượng)

| Nhóm | Trước | Sau follow-up |
|---|---:|---:|
| Domain / integration automated | 28 | **32** |
| Build & static analysis | 25 | **25** |
| SQL / RLS runtime evidence | 8 | **10** (script + matrix; chưa execute) |
| E2E | 0 | **8** (smoke green; full opt-in) |
| Security tooling posture | 7 | **7** (no force fix) |
| **Tổng /100** | 68 | **~82** |

Vẫn **chưa release-ready** cho đến khi `npm run test:sql` PASS trên Docker local.

---

## 6. Việc còn lại (P0)

1. User bật Docker Desktop (admin nếu cần) → `npm run test:sql`  
2. `npm run seed:e2e` + `RUN_E2E_FULL=1 npm run test:e2e`  
3. (Optional) CI GitHub Actions: verify + smoke e2e  

---

*Không dùng `npm audit fix --force` — sẽ kéo Next xuống bản không tương thích.*
