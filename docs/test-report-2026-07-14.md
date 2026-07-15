# Báo cáo kiểm thử tự động — E-Learning v1.2

| Thuộc tính | Giá trị |
|---|---|
| **Dự án** | `elearning` v0.1.0 |
| **Ngày chạy** | 2026-07-14 21:51 (+07:00) |
| **Môi trường** | Windows · Node.js v22.20.0 · npm 10.9.3 |
| **Người chạy** | Grok CLI (tự động) |
| **Commit scope** | Workspace hiện tại (greenfield MVP link submission) |

---

## 1. Tóm tắt điều hành

| Kết quả tổng | **PASS (có hạn chế môi trường)** |
|---|---|
| Cổng chất lượng app (lint / typecheck / unit / build) | **4/4 PASS** |
| Kiểm thử SQL / Supabase local | **SKIPPED** — Docker Desktop daemon không chạy |
| E2E (Playwright/Cypress) | **NOT IMPLEMENTED** |
| Lỗ hổng dependency (npm audit) | **2 moderate**, 0 high/critical |

**Khuyến nghị phát hành:** an toàn cho **dev/staging local** sau khi bật Docker và chạy `db reset` + SQL test. **Chưa** đủ DoD production (thiếu E2E, SQL evidence, CI).

---

## 2. Ma trận cổng chất lượng

| # | Cổng | Lệnh | Exit code | Kết quả | Thời gian (xấp xỉ) |
|---|---|---|---:|---|---|
| 1 | TypeScript strict | `npm run typecheck` (`tsc --noEmit`) | 0 | **PASS** | ~5s |
| 2 | Unit tests (Vitest) | `npm run test` | 0 | **PASS** 19/19 | ~0.5s |
| 3 | ESLint | `npm run lint` | 0 | **PASS** | ~3s |
| 4 | Production build | `npm run build` | 0 | **PASS** | ~20s |
| 5 | SQL constraints (T01.2) | `supabase db reset` + `01_submission_constraints.sql` | — | **SKIPPED** | — |
| 6 | DB lint | `npx supabase db lint` | — | **SKIPPED** | — |
| 7 | npm audit | `npm audit` | 0* | **WARN** (2 moderate) | ~2s |

\* Audit không fail pipeline hiện tại (không có `audit --audit-level=high` trong scripts).

---

## 3. Chi tiết unit tests (Vitest)

**File:** `tests/unit/domain.test.ts`  
**Framework:** Vitest 4.1.10 · environment `node`  
**Kết quả:** **19 passed · 0 failed · 1 file**

### 3.1 Nhóm `computeIsLate` (D-01)

| Test | Kết quả |
|---|---|
| `is false when submitted_at == due_at` | PASS |
| `is false when submitted before due` | PASS |
| `is true when submitted after due` | PASS |

### 3.2 Nhóm `isDeadlineClosed` (D-01)

| Test | Kết quả |
|---|---|
| `open before due` | PASS |
| `closed after due when allow_late=false` | PASS |
| `open after due when allow_late=true` | PASS |

### 3.3 Nhóm `studentCanEditSubmission` (D-02)

| Test | Kết quả |
|---|---|
| `allows first submit` | PASS |
| `allows submitted and returned` | PASS |
| `locks graded` | PASS |

### 3.4 Nhóm `canTeacherTransition`

| Test | Kết quả |
|---|---|
| `grade from submitted/returned` | PASS |
| `return from graded/submitted` | PASS |

### 3.5 Nhóm `assertScoreWithinMax`

| Test | Kết quả |
|---|---|
| `bounds score` | PASS |

### 3.6 Nhóm `submitAssignmentSchema` (Zod)

| Test | Kết quả |
|---|---|
| `accepts valid https` | PASS |
| `accepts http` | PASS |
| `rejects ftp` | PASS |
| `rejects blank url` | PASS |
| `rejects url longer than 2048` | PASS |
| `rejects note longer than 500` | PASS |
| `normalizes empty note to null` | PASS |

**Phạm vi unit:** domain thuần (rules + validation). **Chưa cover:** server actions, RLS, UI component, middleware.

---

## 4. Production build

| Mục | Chi tiết |
|---|---|
| Framework | Next.js 15.5.20 (Turbopack) |
| Compile | Success |
| Static pages | 11 routes generated |
| Middleware | 94 kB |

### Routes

| Route | Loại | Ghi chú |
|---|---|---|
| `/` | ○ Static | Landing |
| `/login` | ƒ Dynamic | Auth |
| `/dashboard` | ƒ Dynamic | App shell |
| `/courses`, `/courses/[id]` | ƒ Dynamic | Course list/detail |
| `/assignments/[id]` | ƒ Dynamic | Student submit |
| `/teacher`, `/teacher/assignments/[id]` | ƒ Dynamic | Teacher grade |
| `/notifications` | ƒ Dynamic | In-app notify |
| `/auth/callback` | ƒ Dynamic | OAuth/code exchange |

---

## 5. Kiểm thử SQL / Supabase (bỏ qua)

| Hạng mục | Trạng thái | Lý do |
|---|---|---|
| Docker Desktop daemon | **DOWN** | `open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified` |
| `npx supabase status` | FAIL | Phụ thuộc Docker |
| `npx supabase db reset` | NOT RUN | Phụ thuộc Docker |
| `supabase/tests/01_submission_constraints.sql` | NOT RUN | Cần Postgres local |

**Script sẵn sàng:** `supabase/tests/01_submission_constraints.sql`  
**Runbook:** `docs/local-supabase-verification.md`

### Lệnh khi Docker đã bật

```powershell
npx supabase start
npx supabase db reset
npx supabase db lint
Get-Content supabase/tests/01_submission_constraints.sql -Raw |
  docker exec -i supabase_db_Elearning psql -U postgres -d postgres
```

**Cases SQL dự kiến (khi chạy):**

- PASS: https / http / URL length 2048 / note 500 / null note / ON CONFLICT upsert  
- PASS (negative): duplicate UNIQUE / ftp / blank URL / URL 2049 / note 501  

---

## 6. Dependency audit

| Severity | Count |
|---|---:|
| critical | 0 |
| high | 0 |
| moderate | 2 |
| low | 0 |
| info | 0 |
| **total** | **2** |

**Đánh giá:** không chặn merge theo tiêu chí “no Critical/High”. Nên rà `npm audit` chi tiết và lên kế hoạch vá moderate trước production.

---

## 7. Độ phủ theo backlog (mapping)

| Task / khu vực | Automated evidence | Ghi chú |
|---|---|---|
| T01.2 Constraints | Script SQL + unit Zod | SQL evidence thiếu (Docker) |
| T01.3 RLS | Không có automated role matrix | Cần SQL policy tests |
| T01.4 Storage exclusion | Doc + code review | Không có runtime grep gate |
| T02.2 Domain rules | 19 unit tests | Strong |
| T02.3–T02.5 Actions | Không | Cần integration tests |
| T03–T04 UI | Build routes only | Cần E2E / a11y |
| T05 CI | Partial (`npm run verify`) | Chưa GitHub Actions |

---

## 8. Kết luận & điểm chất lượng (thang 100)

| Nhóm | Điểm | Nhận xét |
|---|---:|---|
| Logic / domain automated | **28/30** | Unit domain đầy đủ biên URL/deadline/status |
| Build & static analysis | **25/25** | lint + tsc + build xanh |
| Integration / SQL / RLS | **8/25** | Script có, chưa chạy được; không có test action/RLS |
| E2E / regression | **0/10** | Chưa có |
| Security tooling | **7/10** | 0 high/critical; 2 moderate |
| **Tổng** | **68/100** | **PASS dev quality gates; chưa release-ready** |

### Hạng mục fail / gap ưu tiên

1. Bật Docker → chạy `db reset` + SQL test T01.2 (P0 evidence).  
2. Thêm integration tests cho `submitAssignment` / grade / return (mock Supabase hoặc local stack).  
3. Thêm RLS matrix SQL (anonymous / student / teacher / admin / cross-course).  
4. E2E happy path Student nộp → Teacher chấm.  
5. Vá 2 moderate vulnerabilities + gắn CI `npm run verify`.

---

## 9. Lệnh tái chạy báo cáo

```powershell
# Cổng app đầy đủ
npm run verify
# hoặc từng bước:
npm run typecheck
npm run test
npm run lint
npm run build
npm audit
```

---

## 10. Chữ ký chạy thử

| Mục | Giá trị |
|---|---|
| Agent | Grok CLI |
| Report file | `docs/test-report-2026-07-14.md` |
| Overall | **PASS (limited)** — app gates green; DB/E2E incomplete |

*Báo cáo sinh tự động từ lần chạy 2026-07-14. Không thay thế UAT hay nghiệm thu PM.*
