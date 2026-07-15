# Impact Assessment – E-Learning v1.2 (Nộp BTVN bằng Link)

| Thuộc tính | Giá trị |
|---|---|
| Task | **T00.1** – Phân tích tác động và baseline mã nguồn |
| Vai trò | Tech Lead (phối hợp PM) |
| Nguồn yêu cầu | `SRS_Elearning_v1.2_Toi_uu_Nop_BTVN_Bang_Link.docx` (14/07/2026) |
| Backlog | `task.md` |
| Ngày lập | 14/07/2026 |
| Trạng thái | **Đề xuất Tech Lead – chờ PM/Stakeholder duyệt** |

---

## 1. Quyết định baseline và phạm vi

### 1.1. Kết quả rà soát workspace

| Hạng mục | Kết quả |
|---|---|
| Mã nguồn ứng dụng (`app/`, `src/`, `package.json`, …) | **Không có** |
| Schema Supabase / migration hiện hữu | **Không có** |
| Storage bucket, RLS policy, server action, component upload | **Không có** |
| SRS v1.1 (baseline chi tiết các module “giữ nguyên”) | **Không có trong workspace** |
| Tài liệu hiện có | SRS v1.2, `task.md`, `bao_cao_task.md` |

**Kết luận rà soát:** Không thể “rút danh sách file/luồng chịu ảnh hưởng” từ repo chạy thực tế. Việc baseline phải được **định nghĩa mới (greenfield)** theo stack và schema mục tiêu của SRS v1.2; các điểm tích hợp upload cũ được mô hình hóa thành **artifact/luồng sẽ tạo**, không phải file sẽ sửa.

### 1.2. Quyết định baseline (Tech Lead)

| Quyết định | Nội dung |
|---|---|
| **Baseline** | **Greenfield** – khởi tạo dự án mới, **không** kế thừa mã nguồn v1.1 |
| **Stack** | **Next.js 15** (App Router) + **TypeScript** (strict) + **Supabase** (Auth, Postgres, Realtime; Storage chỉ cho tài liệu ngoài submission) + **Vercel** |
| **Schema submissions mục tiêu** | Theo SRS v1.2: `submission_url TEXT NOT NULL`, `note TEXT NULL`; **không** có `file_paths[]` / `content_text` cho submission |
| **Upload file Assignment** | **Không triển khai** luồng upload submission (không bucket/policy/signed URL cho bài nộp) |
| **Phạm vi “giữ nguyên v1.1”** | Auth, Admin CRUD, Course, Session, Progress, Analytics, Quiz, YouTube, MD→DOCX, PPTX: **scaffold tối thiểu + contract tích hợp** theo backlog; chi tiết nghiệp vụ v1.1 chờ **T00.3** |

**Lý do chọn greenfield**

1. Workspace trống mã nguồn → không có baseline code để diff.
2. SRS v1.2 đã chốt stack Next.js 15 + Supabase + Vercel và schema link-only.
3. Tránh “nợ kỹ thuật giả” (API upload, Storage submission) rồi gỡ bỏ trong cùng release.
4. Migration an toàn vẫn được thiết kế **hai đường**: (A) DB trống greenfield; (B) DB legacy có `file_paths` nếu sau này có dump/prod cũ.

### 1.3. Phạm vi impact assessment

**Trong phạm vi (In scope)**

- Mô hình hóa kiến trúc submission-by-URL end-to-end.
- Danh sách artifact sẽ tạo (DB, API, UI, test, ops).
- Luồng dữ liệu nộp/cập nhật/chấm/trả bài.
- Ảnh hưởng Storage, RLS, notification, progress, export.
- Chiến lược migration & rollback (greenfield + legacy hypothetical).
- Rủi ro, giả định, tiêu chí sẵn sàng Sprint 1.

**Ngoài phạm vi (Out of scope – T00.1)**

- Implement code, migration SQL chạy production, UI Figma.
- Chốt quy tắc mơ hồ (`allow_late` khi đóng cửa, sửa link sau `graded`, timezone, email copy, xóa file cũ) → **T00.2**.
- Ma trận regression chi tiết theo SRS v1.1 → **T00.3**.
- Preview embed GitHub/Gist, multi-link, webhook private repo (SRS §6.2 – sau release).

### 1.4. Ma trận thay đổi nghiệp vụ (v1.1 → v1.2 – tham chiếu SRS)

| Hạng mục | v1.1 (tham chiếu SRS) | v1.2 (mục tiêu) | Ảnh hưởng kỹ thuật |
|---|---|---|---|
| Cách nộp | Upload file + content_text | Chỉ URL | Không Storage submission; form URL |
| DB `submissions` | `file_paths[]`, có thể `content_text` | `submission_url` + `note` | Migration/schema mới |
| Validation | MIME + size | `http(s)` + max length | Zod + CHECK DB |
| Teacher chấm | Download file | Click link | UI danh sách + export hyperlink |
| Storage | Lưu file bài nộp | 0 file submission | Gỡ/không tạo bucket submission |

---

## 2. Kiến trúc mục tiêu và danh sách artifact sẽ tạo

### 2.1. Kiến trúc logic (greenfield)

```
┌─────────────────────────────────────────────────────────────────┐
│  Client (Next.js 15 App Router)                                 │
│  Student: Form URL + note | Teacher: List + Grade | Export UI   │
└────────────────────────────┬────────────────────────────────────┘
                             │ Server Actions / Route Handlers
                             │ (validate Zod, auth session)
┌────────────────────────────▼────────────────────────────────────┐
│  Domain layer (TypeScript)                                      │
│  submitAssignment | gradeSubmission | returnSubmission          │
│  progress.markCompleted | notification.notifyTeacher/Student    │
└────────────────────────────┬────────────────────────────────────┘
                             │ Supabase client (service / user JWT)
┌────────────────────────────▼────────────────────────────────────┐
│  Supabase                                                       │
│  Auth (roles) | Postgres + RLS | Realtime | (Storage: non-sub)  │
└─────────────────────────────────────────────────────────────────┘
         Deploy: Vercel  |  Env: SUPABASE_URL, ANON, SERVICE_ROLE
```

**Nguyên tắc**

- **Một submission chính thức / (assignment_id, user_id)** – UPSERT, không version file.
- **Validation kép**: client + server (Zod) + CHECK constraint DB.
- **RLS là lớp bắt buộc**, UI không phải ranh giới bảo mật.
- **Progress + notification** trong cùng giao dịch logic server (thất bại phải quan sát được).
- Storage **không** phục vụ submission; vẫn có thể dùng cho DOCX/MD Assignment, PPTX (ngoài phạm vi submission).

### 2.2. Schema `submissions` mục tiêu (SRS §2.1)

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | UUID | PK | |
| `assignment_id` | UUID | FK NOT NULL | → `assignments` |
| `user_id` | UUID | FK NOT NULL | Student |
| `submission_url` | TEXT | NOT NULL, CHECK `^https?://`, ≤ 2048 | Link bài làm |
| `note` | TEXT | NULL, ≤ 500 | Ghi chú tùy chọn |
| `submitted_at` | TIMESTAMPTZ | DEFAULT now() | Cập nhật khi nộp/sửa link |
| `score` | NUMERIC(5,2) | NULL | Teacher |
| `feedback_md` | TEXT | NULL | Markdown |
| `graded_by` | UUID | FK NULL | Teacher |
| `graded_at` | TIMESTAMPTZ | NULL | |
| `status` | enum | DEFAULT `submitted` | `submitted` \| `graded` \| `returned` |
| `is_late` | BOOLEAN | DEFAULT false | `now() > due_at` ∧ `allow_late` |

**Constraint / index bắt buộc (Sprint 1 – T01.x)**

- `UNIQUE (assignment_id, user_id)`
- `CHECK (submission_url ~* '^https?://')`
- Giới hạn độ dài URL/note (CHECK hoặc enforce app + DB)
- Index gợi ý: `(assignment_id)`, `(user_id)`, `(status)` phục vụ list Teacher

### 2.3. Artifact sẽ tạo (danh sách tích hợp – thay cho “file chịu ảnh hưởng” khi greenfield)

#### A. Khởi tạo dự án & hạ tầng

| # | Artifact | Mục đích |
|---|---|---|
| A1 | Repo Next.js 15 + TS + ESLint/Prettier | Baseline build |
| A2 | Supabase project + `supabase/migrations/*` | Schema/RLS |
| A3 | Env template (`.env.example`) | Vercel/local |
| A4 | CI tối thiểu (typecheck/lint/test) | Cổng chất lượng |

#### B. Database & bảo mật (EPIC-01)

| # | Artifact | Task |
|---|---|---|
| B1 | Migration init schema (courses, assignments, submissions, progress, notifications, … tối thiểu) | T01.1 |
| B2 | Constraint UNIQUE + CHECK + index | T01.2 |
| B3 | RLS policies 3 role | T01.3 |
| B4 | Không tạo (hoặc explicit deny) Storage path submission; tài liệu non-submission tách bucket | T01.4 |
| B5 | Seed dev (1 course, assignment, student, teacher) | QA |

#### C. Domain / API (EPIC-02)

| # | Artifact | Task |
|---|---|---|
| C1 | Types generated / hand-written `Database` + DTO | T02.1 |
| C2 | Zod `submissionSchema` (shared client/server) | T02.2 |
| C3 | `submitAssignment(assignmentId, url, note)` | T02.3 |
| C4 | Progress + notification hooks sau submit | T02.4 |
| C5 | `gradeSubmission` / `returnSubmission` | T02.5 |

#### D. UI (EPIC-03, EPIC-04)

| # | Artifact | Task |
|---|---|---|
| D1 | Student: form URL (thay FileUploader – **không implement FileUploader submission**) | T03.1–T03.4 |
| D2 | Teacher: list submissions + grade form | T04.1–T04.2 |
| D3 | Export điểm + cột “Link bài làm” (hyperlink Excel nếu hỗ trợ) | T04.3 |

#### E. Chất lượng & phát hành (EPIC-05)

| # | Artifact | Task |
|---|---|---|
| E1 | Unit/integration tests domain | T05.1 |
| E2 | E2E luồng chính (Playwright/Cypress – chốt khi scaffold) | T05.2 |
| E3 | Security/a11y checklist | T05.3 |
| E4 | Runbook migration/rollback, release note, monitoring submit errors | T05.5 |

### 2.4. Điểm “tích hợp upload cũ” – checklist không bỏ sót (greenfield)

Vì không có code upload cũ, Tech Lead yêu cầu **cấm / không tạo** các điểm sau cho submission; checklist nghiệm thu T00.1 / regression:

| # | Điểm tích hợp cũ (v1.1 hypothetical) | Hành động greenfield v1.2 |
|---|---|---|
| 1 | Cột `file_paths[]` / `content_text` trên `submissions` | **Không tạo**; chỉ `submission_url` + `note` |
| 2 | Bucket Storage `assignment-submissions` / path `submissions/*` | **Không tạo**; policy deny nếu bucket dùng chung |
| 3 | Signed URL upload/download bài nộp | **Không implement** API |
| 4 | Component `FileUploader` trên Assignment | **Form URL** thay thế; không mount uploader |
| 5 | MIME whitelist / size limit submission | Thay bằng Zod URL + max length |
| 6 | `allowed_file_types[]` trên Assignment create (UC13) | **Không cấu hình** (SRS §5.1) |
| 7 | Export “danh sách file” | Export **cột Link** |
| 8 | Copy toast “Nộp bài thành công” | “**Đã nộp link bài làm thành công**” |
| 9 | Progress trigger theo “file uploaded” | Trigger theo **UPSERT submission URL thành công** |
| 10 | Notification payload chứa file name | Payload chứa **URL** (và metadata an toàn) |

---

## 3. Luồng dữ liệu submission URL

### 3.1. Nộp / cập nhật link (Student) – UC19

```
Student → Form (URL + note)
       → Client Zod validate
       → Server Action submitAssignment(assignmentId, url, note)
            1. Auth: session student
            2. Guard: enrolled, assignment published, cửa sổ nộp (due_at / allow_late – chi tiết T00.2)
            3. Re-validate Zod
            4. Tính is_late := (now() > due_at) AND allow_late
            5. UPSERT submissions
                 ON CONFLICT (assignment_id, user_id)
                 SET submission_url, note, submitted_at=now(),
                     status='submitted', is_late=...
                 (quy tắc cho phép update khi status ∈ {submitted, returned};
                  graded: chờ T00.2)
            6. UPDATE progress SET status='completed' (assignment item)
            7. INSERT notification (teacher: có bài cần chấm)
            8. Realtime/email nếu hạ tầng có
       → UI: toast thành công + hiển thị link / copy / badge trễ
```

**Hậu điều kiện:** đúng 1 row submission / (assignment, student); progress completed; teacher được notify.

### 3.2. Chấm điểm / trả bài (Teacher)

```
Teacher → List submissions (RLS: course mình dạy)
       → Mở submission_url (target=_blank, rel=noopener noreferrer)
       → grade: score ≤ max_score, feedback_md, status=graded,
                graded_by, graded_at
       → return: status=returned + notify Student cập nhật link
Student (returned) → cập nhật URL → status=submitted (lặp 3.1)
```

### 3.3. Máy trạng thái (SRS §5.2)

```
[*] → submitted          (Student nộp link)
submitted → graded       (Teacher chấm)
graded → returned        (Yêu cầu sửa link)
returned → submitted     (Student cập nhật link)
submitted → submitted    (Update link trước khi chấm)
```

### 3.4. Ranh giới dữ liệu quan trọng

| Dữ liệu | Nơi lưu | Ghi chú |
|---|---|---|
| Nội dung bài làm | **Ngoài hệ thống** (GitHub/Drive/…) | Hệ thống chỉ lưu URL + metadata |
| `submission_url`, `note`, điểm, feedback | Postgres `submissions` | Source of truth chấm bài |
| File đề bài DOCX/MD, PPTX | Storage (nếu dùng) | **Không** phải submission |
| File bài nộp học sinh | **Không lưu** | Tiết kiệm 100% storage submission (SRS) |

---

## 4. Ảnh hưởng Storage / RLS / Notification / Progress / Export

### 4.1. Storage

| Khía cạnh | Ảnh hưởng v1.2 |
|---|---|
| Submission upload | **Loại bỏ hoàn toàn** – không API, không signed URL, không lifecycle file bài nộp |
| Chi phí / băng thông | Giảm mạnh so với zip/project C++ |
| Rủi ro malware file | Giảm (không nhận binary bài nộp) |
| Upload hợp lệ ngoài phạm vi | Assignment DOCX/MD, PPTX, tài liệu khác: **giữ khả năng** khi scaffold module tương ứng; tách bucket/path rõ ràng |
| Dọn dữ liệu file cũ | Chỉ khi có DB/storage legacy + Stakeholder duyệt (**T00.2**); greenfield thuần: N/A |

### 4.2. RLS

Logic **không đổi ý định** so với SRS (Student own row; Teacher course-scoped update chấm; Admin full). Greenfield cần **viết policy từ đầu** và chứng minh bằng test 3 role:

| Role | SELECT | INSERT | UPDATE |
|---|---|---|---|
| Student | Submission của mình | Submission của mình | URL/note/status theo rule (không ghi score/feedback/graded_*) |
| Teacher | Submissions assignment thuộc course dạy | — | score, feedback_md, status, graded_by, graded_at |
| Admin | Full | Full | Full |

**Bổ sung an toàn (khuyến nghị Tech Lead)**

- Column-level hoặc trigger chặn Student sửa điểm/feedback.
- Policy UPDATE Student chỉ khi `status IN ('submitted','returned')` (hoặc theo T00.2).
- Mọi server action dùng JWT user; service role chỉ trong job/admin có kiểm soát.

### 4.3. Notification

| Sự kiện | Người nhận | Nội dung gợi ý |
|---|---|---|
| Submit/update link thành công | Teacher | Có bài / link mới cần chấm (assignment, student, URL rút gọn/metadata) |
| Grade | Student | Đã chấm + điểm/feedback (theo module notification hiện có) |
| Return | Student | Yêu cầu cập nhật link |

- Copy submit success UI: **“Đã nộp link bài làm thành công”**.
- Realtime Supabase channel + email: **nếu** scaffold auth/notification hỗ trợ; T00.2 chốt bắt buộc email hay không.
- Lỗi partial (submit OK, notify fail): log + metric; không “nuốt” im lặng (T02.4).

### 4.4. Progress

| Khi | Hành vi |
|---|---|
| UPSERT submission thành công | Progress item Assignment → **`completed`** |
| Return / re-submit | Giữ completed (đã nộp); không “mở lại” trừ khi product T00.2 yêu cầu khác |
| Submit fail | Progress **không** đổi |

Phụ thuộc bảng `progress` (hoặc tương đương) trong schema tối thiểu Sprint 1; chi tiết field theo T00.3 khi có v1.1.

### 4.5. Export điểm

| Hạng mục | Yêu cầu |
|---|---|
| Cột mới | **“Link bài làm”** = `submission_url` |
| Excel | Hyperlink clickable nếu thư viện export hỗ trợ |
| Regression | Không phá format/logic cột điểm, tên HS, status hiện có (khi module export được scaffold) |
| Không xuất | Đường dẫn Storage / file name bài nộp |

---

## 5. Migration an toàn và rollback

### 5.1. Bối cảnh kép

| Kịch bản | Khả năng | Chiến lược |
|---|---|---|
| **G1 – Greenfield (baseline chính)** | DB trống / chỉ seed | Migration **init** schema v1.2 đúng chuẩn; không cần backfill URL |
| **L1 – Legacy (dự phòng)** | Sau này có dump/prod v1.1 có `file_paths` | Migration **nhiều bước** + backup + rollback diễn tập |

### 5.2. Greenfield (G1) – đường đi mặc định

1. Tạo enum `submission_status` (`submitted`, `graded`, `returned`).
2. Tạo bảng `submissions` với cột v1.2 + UNIQUE + CHECK + index.
3. Gắn RLS + grants.
4. Seed dev; chạy test constraint (URL sai, trùng cặp, note dài).
5. **Không** có bước DROP `file_paths` vì cột không tồn tại.

**Rollback G1:** `supabase db reset` / drop migration trên môi trường dev-only; production greenfield lần đầu: reverse migration DROP TABLE (chỉ khi chưa có dữ liệu thật) hoặc restore snapshot.

### 5.3. Legacy (L1) – nếu phát hiện DB cũ

**Nguyên tắc:** backup → audit → expand → backfill → contract → cleanup (không big-bang DROP ngay).

| Bước | Hành động | Ghi chú |
|---|---|---|
| 0 | Snapshot DB + (tuỳ chọn) inventory Storage `submissions/*` | Bắt buộc trước prod |
| 1 | `ADD COLUMN submission_url TEXT NULL`, `ADD COLUMN note TEXT NULL` | Expand – dual-write nếu còn app cũ |
| 2 | Backfill: map URL từ metadata nếu có; nếu chỉ có file → placeholder policy (vd. signed URL tạm **hoặc** URL internal “legacy://…” – **chốt T00.2**) | Không được `SET NOT NULL` khi còn NULL |
| 3 | Audit: `COUNT(*) WHERE submission_url IS NULL` = 0 | Gate |
| 4 | `SET NOT NULL`, CHECK http(s), UNIQUE, index | Contract |
| 5 | Deploy app chỉ đọc/ghi URL | Cắt dual-write |
| 6 | `DROP COLUMN file_paths` (và `content_text` nếu có) | Sau ổn định |
| 7 | Xóa object Storage cũ | **Chỉ sau** Stakeholder (**T00.2**), có retention |

### 5.4. Rollback legacy

| Giai đoạn đã apply | Rollback |
|---|---|
| Chỉ ADD cột nullable | DROP cột mới |
| Đã backfill, chưa DROP cũ | Giữ dual-column; revert app deploy |
| Đã DROP `file_paths` | **Restore snapshot** (không khôi phục file từ DB); Storage object chỉ còn nếu chưa xóa |
| Đã xóa Storage | **Không rollback nội dung file** – chỉ metadata nếu còn backup object |

**Yêu cầu vận hành:** runbook + diễn tập rollback trên staging trước UAT (T05.5).

### 5.5. Rủi ro migration & kiểm soát

| Rủi ro | Kiểm soát |
|---|---|
| Mất submission cũ | Backup; cấm DROP trước audit |
| `NOT NULL` fail | Backfill gate + default policy T00.2 |
| UNIQUE conflict (nhiều file-version cũ) | Chọn “bản nộp mới nhất” khi gộp |
| Downtime | Migration online expand/contract; deploy app theo cờ feature nếu cần |

---

## 6. Rủi ro, giả định và tiêu chí sẵn sàng Sprint 1

### 6.1. Rủi ro (Tech Lead)

| ID | Rủi ro | Mức | Giảm thiểu | Owner |
|---|---|---|---|---|
| R1 | Greenfield thiếu SRS v1.1 → regress module “giữ nguyên” | Cao | T00.3 checklist; scaffold tối thiểu; không suy diễn deep feature | PM + QA |
| R2 | Quy tắc deadline/graded/update chưa chốt → rework API/UI | Cao | **T00.2** trước/cùng đầu Sprint 1 | PM + Stakeholder |
| R3 | URL hợp lệ nhưng nội dung mất quyền / bị xóa | TB | Copy UI cảnh báo Teacher; lưu `submitted_at` + audit | Product |
| R4 | Link độc hại / tab-nabbing / XSS feedback MD | Cao | Chỉ http(s); `noopener noreferrer`; sanitize Markdown; test T05.3 | Sec + FE |
| R5 | RLS “đúng UI” nhưng bypass API | Cao | Test JWT 3 role trực tiếp Supabase | BE + Sec |
| R6 | Partial failure progress/notification | TB | Transaction/outbox hoặc detect + metric T02.4 | Full-stack |
| R7 | Scope creep embed GitHub / multi-link | Thấp | Giữ §6.2 post-release | Tech Lead |
| R8 | Migration legacy bất ngờ xuất hiện mid-sprint | TB | Giữ script L1 sẵn; freeze schema G1 | BE |

### 6.2. Giả định làm việc

1. Baseline **greenfield** được PM/Stakeholder chấp nhận cho release v1.2 link-only.
2. Stack **Next.js 15 + TypeScript + Supabase + Vercel** là chuẩn triển khai.
3. Chưa có dữ liệu production submission file trong workspace hiện tại.
4. Một student – một submission chính thức / assignment (UPSERT).
5. Domain gợi ý (GitHub, Replit, Drive…) **không** chặn domain HTTPS khác.
6. Module ngoài submission được làm **đủ để tích hợp** (auth/enrollment/assignment published/progress/notification); chi tiết v1.1 theo T00.3.
7. Timezone, nộp khi `allow_late=false`, sửa sau `graded`, email bắt buộc: **mặc định tạm** theo SRS chữ đen; mọi chỗ mơ hồ đánh dấu **TBD – T00.2** trong AC implement.
8. Không yêu cầu `submission_history` trong Sprint 1 (SRS: có thể thêm sau).

### 6.3. Tiêu chí sẵn sàng Sprint 1 (Definition of Ready – Sprint 1)

Sprint 1 theo backlog: **T01.1–T01.4, T02.1–T02.2** (nền tảng dữ liệu, bảo mật, types, Zod).

Sprint 1 **được phép kickoff** khi:

| # | Tiêu chí | Nguồn |
|---|---|---|
| S1 | Impact assessment (tài liệu này) được **Tech Lead + PM duyệt** | T00.1 DoD |
| S2 | Baseline greenfield + stack được **ghi nhận chính thức** (doc này hoặc AC) | T00.1 |
| S3 | Checklist 10 điểm “không tạo upload submission” được team acknowledge | §2.4 |
| S4 | T00.2: các quyết định P0 (late khi đóng cửa, update sau graded, timezone, cleanup file) **đã chốt hoặc có default tạm + ticket** | T00.2 |
| S5 | Supabase project dev + quyền tạo migration sẵn | DevOps |
| S6 | Repo Next.js 15 + TS khởi tạo được (hoặc task scaffold đầu Sprint 1) | Tech Lead |
| S7 | T00.3: có ít nhất **skeleton regression checklist** (có thể hoàn thiện song song) | T00.3 |
| S8 | Môi trường secret (anon/service role) không commit vào git | Sec |

**Deliverable kỳ vọng cuối Sprint 1**

- Migration schema `submissions` v1.2 + constraint + RLS có test 3 role.
- Không tồn tại đường upload submission trong codebase.
- Types + Zod URL/note shared; typecheck/lint sạch trên artifact đã tạo.
- Runbook migration G1 (+ phác thảo L1) trong `docs/` hoặc folder supabase.

### 6.4. Definition of Done tham chiếu T00.1

| Tiêu chí DoD T00.1 | Trạng thái |
|---|---|
| Có impact assessment | **Đạt** – file này |
| Tech Lead duyệt nội dung kỹ thuật | **Đạt (tác giả)** – chờ PM đồng duyệt quy trình |
| Không bỏ sót điểm tích hợp upload cũ | **Đạt** – checklist §2.4 (mô hình hóa greenfield) |
| Danh sách file/luồng chịu ảnh hưởng | **Đạt dạng artifact sẽ tạo** §2.3 (vì không có source) |
| Kế hoạch rollback migration | **Đạt** – §5 |

---

## 7. Khuyến nghị bước tiếp theo

1. **PM duyệt** tài liệu này và xác nhận baseline greenfield trên nhật ký dự án.
2. Chạy **T00.2** (quy tắc mơ hồ) trước khi freeze AC cho T01/T02.
3. Song song **T00.3** (SRS v1.1 + regression).
4. Sprint 1: scaffold repo + migration G1 + RLS + Zod/types theo T01.*, T02.1–T02.2.
5. Không mở rộng embed/multi-link cho đến sau pilot 1 lớp (SRS kết luận).

---

## 8. Phê duyệt

| Vai trò | Họ tên | Kết quả | Ngày |
|---|---|---|---|
| Tech Lead | (Grok CLI / Tech Lead agent) | **Đề xuất baseline greenfield – ready for PM review** | 14/07/2026 |
| PM | | ☐ Duyệt / ☐ Yêu cầu sửa | |
| Stakeholder (nếu cần) | | ☐ Duyệt baseline | |

---

*Tài liệu thuộc task T00.1. Không thay thế SRS; mọi mâu thuẫn với SRS v1.2 lấy SRS làm chuẩn, trừ khi Stakeholder quyết định khác trong T00.2.*
)
