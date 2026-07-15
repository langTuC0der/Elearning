# Báo cáo thực hiện và nghiệm thu task - E-Learning v1.2

## Quy ước vận hành

1. Grok CLI phải đăng nhập thành công trước khi nhận và chạy task.
2. Mỗi lần thực hiện, Grok CLI báo cáo: task ID, phạm vi đã làm, file thay đổi, lệnh test/lint/build đã chạy, kết quả, ảnh/chứng cứ UI (nếu có), rủi ro và phần chưa hoàn thành.
3. PM (Codex) kiểm tra thay đổi và nghiệm thu theo 3 nhóm: logic/code, UI/UX, test & vận hành.
4. Điểm nghiệm thu là thang 100. Chỉ khi tổng điểm trên 90 mới được chuyển task sang hoàn thành.
5. Nếu điểm từ 90 trở xuống, PM nêu rõ lỗi/điểm cần cải tiến; Grok CLI phải sửa và báo cáo lại cùng task ID.
6. Sau khi nghiệm thu đạt: cập nhật trạng thái task trong `task.md`, ghi kết quả ở đây và mới giao task tiếp theo.

## Tiêu chí chấm điểm

| Nhóm | Điểm tối đa | Nội dung |
|---|---:|---|
| Logic / Code | 50 | Đúng yêu cầu, an toàn, cấu trúc rõ ràng, xử lý lỗi và edge case |
| UI / UX | 25 | Dễ dùng, trạng thái tải/lỗi rõ ràng, responsive, accessibility cơ bản |
| Test & vận hành | 25 | Test phù hợp, lint/type-check/build, không regression, tài liệu/cấu hình cần thiết |
| **Tổng** | **100** | **Đạt khi > 90** |

## Nhật ký task

### Sprint Release v2 (2026-07-15)

| Mục | Nội dung |
|---|---|
| **Task list** | `docs/task-sprint-release-v2.md` (S2.1–S2.6) |
| **S2.1 Export CSV** | Cột Link + chống formula injection + nút Teacher |
| **S2.2–S2.4 UX** | Copy link, domain badge, SafeMarkdown, filter status/late/search |
| **S2.5** | `audit_events` migration + `docs/release-runbook.md` |
| **S2.6 E2E full** | **PASS** submit→grade (Playwright) |
| **Vitest** | **41/41 PASS** |
| **Build** | PASS |
| **Fix phụ** | service_role grants; notification student→teacher RLS; seed assert errors |

### SQL runtime via terminal (2026-07-15 ~00:20)

| Mục | Nội dung |
|---|---|
| **Báo cáo** | `docs/test-report-sql-runtime-2026-07-15.md` |
| **Docker / supabase db reset** | **PASS** (4 migrations) |
| **01_submission_constraints.sql** | **PASS** |
| **02_rls_matrix.sql** | **PASS** |
| **Vitest** | **38/38 PASS** |

### Gap follow-up (2026-07-14 ~22:08)

| Mục | Nội dung |
|---|---|
| **Báo cáo** | `docs/test-report-gap-followup-2026-07-14.md` |
| **Integration workflow** | 19 tests PASS (`tests/integration/submit-workflow.test.ts`) |
| **Tổng Vitest** | **38/38 PASS** |
| **E2E smoke** | **3/3 PASS** (Playwright) |
| **SQL/Docker** | **BLOCKED** — Docker service Stopped / no admin to start |
| **RLS matrix SQL** | Script `02_rls_matrix.sql` + `npm run test:sql` sẵn |
| **audit force** | Không chạy (tuân thủ) |
| **Điểm quality (agent)** | ~**82/100** (lên từ 68; còn thiếu SQL runtime) |

### Automated test run (2026-07-14 21:51)

| Mục | Nội dung |
|---|---|
| **Báo cáo** | `docs/test-report-2026-07-14.md` |
| **typecheck / lint / test / build** | PASS (19 unit tests) |
| **SQL / Supabase** | SKIPPED (Docker daemon down) |
| **npm audit** | 2 moderate, 0 high/critical |
| **Điểm quality tổng (agent)** | **68/100** — dev gates OK, chưa release-ready |

### T01.2 + MVP Sprint 1–3 (Grok full autonomy 2026-07-14)

| Mục | Nội dung |
|---|---|
| **Trạng thái** | Hoàn thành kỹ thuật (chờ PM chấm điểm) |
| **Phạm vi** | T01.2 constraints/index; T01.3 RLS; T01.4 storage exclusion; T02.1–T02.5 domain+actions; T03 auth+Student UI; T04 Teacher+notifications; unit tests |
| **File chính** | `supabase/migrations/20260714000002_*.sql`, `…00003_*.sql`, `…00004_*.sql`, `supabase/tests/01_submission_constraints.sql`, `src/lib/**`, `src/app/**`, `src/components/**`, `tests/unit/domain.test.ts`, `docs/superpowers/**` |
| **Kiểm chứng** | `npm run typecheck` pass; `npm run test` 19/19 pass; `npm run lint` pass; `npm run build` pass. `supabase db reset` **chưa chạy** — Docker Desktop daemon không sẵn (pipe `dockerDesktopLinuxEngine` missing). SQL test file sẵn sàng khi Docker up. |
| **Chứng cứ UI** | Routes: `/`, `/login`, `/dashboard`, `/courses`, `/assignments/[id]`, `/teacher`, `/teacher/assignments/[id]`, `/notifications` — build generate OK. |
| **Rủi ro / giả định** | Cần `npx supabase start` + Auth users + `course_members` để demo end-to-end; nested select types hand-cast; notification insert phụ thuộc membership teacher–student; export CSV (T04.4) chưa làm; E2E Playwright chưa thêm. |
| **Quyết định tiếp theo** | Bật Docker → `db reset` + SQL test; seed memberships; UAT pilot; CI GitHub Actions (T05). |

---

### T00.1

| Mục | Nội dung |
|---|---|
| **Trạng thái** | Hoàn thành |
| **Phạm vi** | Impact assessment greenfield (baseline mã nguồn, danh sách điểm tích hợp upload cũ, kế hoạch rollback) |
| **File thay đổi** | `docs/impact-assessment.md` |
| **Test / Lint / Build** | Không áp dụng — chưa có source code trong workspace |
| **Chứng cứ UI** | Không áp dụng |
| **Nghiệm thu PM** | Logic/Code: **48/50** · UI/UX: **22/25** · Test & vận hành: **23/25** · **Tổng: 93/100** |
| **Rủi ro / giả định chính** | Repo greenfield: không có schema/API/component upload hiện hữu để rà soát runtime; mọi điểm tích hợp và cấm upload file cũ dựa trên SRS v1.2 + giả định stack. Các quy tắc mơ hồ (late submit, sửa link sau graded, timezone, notification, xoá file cũ) chờ chốt ở T00.2. |
| **Quyết định tiếp theo** | Chuyển sang **T00.2** — Chốt các quy tắc còn mơ hồ |

### T01.1

| Mục | Nội dung |
|---|---|
| **Trạng thái** | Hoàn thành |
| **Phạm vi** | Khởi tạo baseline Next.js 15 và migration Supabase greenfield cho luồng nộp bài bằng link. |
| **File thay đổi** | `package.json`, `src/`, `supabase/config.toml`, `supabase/migrations/20260714000001_init_schema.sql`, `.env.example`, `README.md`. |
| **Kiểm chứng** | `npm run lint` — pass; `npm run build` — pass; `npx.cmd supabase start` — pass; `npx.cmd supabase db reset` — áp migration thành công; `npx.cmd supabase db lint` — `No schema errors found`. |
| **Chứng cứ UI** | Không áp dụng: task thiết lập nền tảng và schema. |
| **Nghiệm thu PM** | Logic/Code: **48/50** · UI/UX: **21/25** · Test & vận hành: **25/25** · **Tổng: 94/100** |
| **Rủi ro / giả định chính** | Khóa Supabase local chỉ dùng development, không commit vào Git hoặc tái sử dụng cho production. RLS, constraint mở rộng và type/validation thuộc các task tiếp theo. |
| **Quyết định tiếp theo** | Chuyển sang **T01.2** — thêm constraint, index và test schema. |

### T00.2

| Mục | Nội dung |
|---|---|
| **Trạng thái** | Hoàn thành |
| **Phạm vi** | Chốt các quy tắc còn mơ hồ D-01 đến D-06 |
| **File thay đổi** | `docs/decision-log.md` |
| **Test / Lint / Build** | Không áp dụng — task tài liệu / chưa có source code trong workspace |
| **Chứng cứ UI** | Không áp dụng |
| **Nghiệm thu PM** | Logic/Code: **49/50** · UI/UX: **24/25** · Test & vận hành: **21/25** · **Tổng: 94/100** |
| **Rủi ro / giả định chính** | Quyết định nghiệp vụ đã chốt (D-01–D-06) nhưng chưa có mã nguồn để áp dụng/verify; regression v1.1 (T00.3) vẫn mở; migration/RLS/UI phụ thuộc đúng triển khai các quyết định này. |
| **Quyết định tiếp theo** | Chuyển sang scaffold mã nguồn Sprint 1 (**T01.1**, **T01.2**, **T02.1**, **T02.2**) |
