# Decision Log – E-Learning v1.2 (Chốt quy tắc mơ hồ)

| Thuộc tính | Giá trị |
|---|---|
| Task | **T00.2** – Chốt các quy tắc còn mơ hồ |
| Vai trò | PM + Stakeholder (ghi nhận bởi Tech Lead / triển khai) |
| Nguồn yêu cầu | `SRS_Elearning_v1.2_Toi_uu_Nop_BTVN_Bang_Link.docx` (14/07/2026) |
| Tham chiếu trước | `docs/impact-assessment.md` (T00.1), `task.md` (EPIC-00 → EPIC-03) |
| Ngày chốt | 14/07/2026 |
| Trạng thái | **Đã chốt** – dùng để freeze AC cho T01/T02/T03 |

---

## 0. Mục đích và phạm vi tài liệu

Tài liệu này **đóng các TBD** còn mở sau T00.1, biến chúng thành:

1. Quyết định sản phẩm có hiệu lực (Decision).
2. Lý do (Rationale).
3. Acceptance criteria **kiểm thử được** (Given / When / Then hoặc bảng ma trận).
4. Tác động kỹ thuật: **Migration / API / UI / RLS**.
5. **SRS amendment** và **backlog amendment** tham chiếu (mục § cần sửa khi cập nhật tài liệu chính thức).

**Không** thay thế SRS; khi mâu thuẫn với chữ đen SRS v1.2, **decision log này thắng** cho các hạng mục đã chốt dưới đây (theo phê duyệt PM/Stakeholder 14/07/2026).

**Ngoài phạm vi T00.2:** implement code, migration production, Figma; regression ma trận v1.1 (T00.3).

---

## 1. Tóm tắt quyết định (executive summary)

| ID | Chủ đề | Quyết định ngắn |
|---|---|---|
| **D-01** | Nộp/cập nhật sau `due_at` | `allow_late=false` → **từ chối**; `allow_late=true` → **chấp nhận** + `is_late=true` |
| **D-02** | Cửa sổ sửa link theo `status` | Chỉ khi `submitted` hoặc `returned`; **`graded` bị khóa** |
| **D-03** | Timezone / deadline | Lưu **TIMESTAMPTZ UTC**; UI nhập/hiển thị **Asia/Ho_Chi_Minh** |
| **D-04** | Notification | **In-app bắt buộc**; **email out-of-scope** release đầu, không được làm hỏng flow |
| **D-05** | Dữ liệu file submission cũ | **Greenfield: không có file cũ**; legacy (nếu sau này): retention **30 ngày** sau migration đã xác minh, xóa **có phê duyệt** |
| **D-06** | Assignment chưa publish | Student **không thấy / không nộp** assignment `unpublished` |

---

## 2. Chi tiết từng quyết định

### D-01 — Hành vi sau `due_at` và cờ `allow_late`

#### Quyết định

| Điều kiện | Hành vi hệ thống |
|---|---|
| `now_utc() ≤ due_at` | Cho phép nộp lần đầu hoặc cập nhật (nếu status cho phép theo D-02); `is_late = false` |
| `now_utc() > due_at` **và** `allow_late = true` | Cho phép nộp/cập nhật; gán **`is_late = true`** |
| `now_utc() > due_at` **và** `allow_late = false` | **Từ chối** mọi INSERT/UPDATE submission từ Student (nộp mới và cập nhật link) |

Định nghĩa so sánh thời gian: luôn so trên **UTC** (xem D-03). Công thức `is_late`:

```text
is_late := (submitted_at > due_at)
```

Khi nộp/cập nhật **trước hoặc đúng** `due_at`: `is_late = false`.  
Khi nộp/cập nhật **sau** `due_at` (chỉ khi `allow_late = true`): `is_late = true`.  
Mỗi lần cập nhật hợp lệ **tính lại** `is_late` theo `submitted_at` mới (và cập nhật `submitted_at`).

> **Ghi chú so với impact-assessment T00.1:** công thức tạm `is_late := (now() > due_at) AND allow_late` được **thay** bằng so sánh `submitted_at > due_at` (đúng ngữ nghĩa “nộp trễ”), vì khi `allow_late = false` request đã bị từ chối nên không tồn tại bản ghi trễ trong nhánh đó.

#### Lý do

1. SRS §4.3 đã nêu late submit khi `allow_late = true` nhưng **không** nêu rõ hành vi khi `allow_late = false` sau hạn.
2. Từ chối khi đóng cửa (`allow_late = false`) tránh “lách” deadline; badge “Nộp trễ” chỉ có ý nghĩa khi cửa sổ trễ được mở có chủ đích.
3. Tính lại `is_late` mỗi lần cập nhật đảm bảo báo cáo/export phản ánh lần nộp cuối, không “đóng băng” cờ sai.

#### Acceptance criteria (kiểm thử được)

| ID | Tiêu chí | Cách kiểm |
|---|---|---|
| **AC-D01-01** | Trước `due_at`, Student nộp thành công; `status=submitted`, `is_late=false` | Unit/integration + DB assert |
| **AC-D01-02** | Sau `due_at`, `allow_late=true`: nộp thành công; `is_late=true` | Fixed clock / mock `now` |
| **AC-D01-03** | Sau `due_at`, `allow_late=false`: server trả lỗi nghiệp vụ (vd. `DEADLINE_CLOSED`); **không** tạo/sửa row | Assert HTTP/action error + DB unchanged |
| **AC-D01-04** | Cập nhật link sau hạn với `allow_late=true`: được phép (nếu status ∈ {submitted, returned}); `is_late=true`, `submitted_at` mới | Integration |
| **AC-D01-05** | Cập nhật link sau hạn với `allow_late=false`: bị từ chối giống nộp mới | Integration |
| **AC-D01-06** | Thông báo lỗi tiếng Việt rõ ràng (không stack trace) | UI/API contract test |
| **AC-D01-07** | Edge: `now == due_at` (cùng giây UTC) → **không** trễ (`is_late=false`), vẫn cho nộp | Boundary test |

**Mã lỗi gợi ý (API/domain):** `DEADLINE_CLOSED`, `ASSIGNMENT_NOT_FOUND`, `NOT_ENROLLED` (dùng thống nhất T02.3).

#### Tác động kỹ thuật

| Lớp | Tác động |
|---|---|
| **Migration** | Cột `assignments.due_at TIMESTAMPTZ NOT NULL`, `assignments.allow_late BOOLEAN NOT NULL DEFAULT false`; `submissions.is_late BOOLEAN NOT NULL DEFAULT false`. Không cần cột timezone trên row. |
| **API / Server action** | Guard trong `submitAssignment` **trước** UPSERT: nếu `now_utc() > due_at AND NOT allow_late` → throw domain error. Gán `is_late` từ `submitted_at > due_at`. |
| **UI** | Student form: khóa submit + copy giải thích khi cửa đóng; badge “Nộp trễ” chỉ khi `is_late=true`. Teacher list/export hiển thị `is_late`. |
| **RLS** | RLS **không** thay thế business guard deadline (khó biểu diễn `now()` vs assignment row an toàn/ổn định). Enforce chính ở **server action + domain**; RLS giữ ownership. Có thể bổ sung policy chặt hơn sau nếu đo được nhu cầu. |

#### SRS / Backlog amendment

| Tài liệu | Mục tham chiếu | Nội dung amendment |
|---|---|---|
| **SRS v1.2** | §4.3 Business Rules – “Late submit” | Bổ sung nhánh: `allow_late=false` ∧ quá hạn → **từ chối** nộp/cập nhật. Làm rõ `is_late := submitted_at > due_at`. |
| **SRS v1.2** | §3.1 UC19, §3.2 flowchart | Thêm node quyết định “Còn cửa sổ nộp?” trước UPSERT. |
| **Backlog** | T02.3, T03.3, T03.x badge | AC implement bám AC-D01-\*; error code `DEADLINE_CLOSED`. |
| **impact-assessment** | §3.1 bước 2–4, công thức `is_late` | Cập nhật theo D-01 khi revise tài liệu (không bắt buộc trong T00.2). |

---

### D-02 — Cập nhật link theo `status` (khóa khi `graded`)

#### Quyết định

| `status` hiện tại | Student UPDATE `submission_url` / `note` | Ghi chú |
|---|---|---|
| *(chưa có row)* | INSERT (nộp lần đầu) nếu cửa sổ nộp cho phép (D-01, D-06) | `status → submitted` |
| `submitted` | **Cho phép** | `status` giữ `submitted`; cập nhật URL/note/`submitted_at`/`is_late` |
| `returned` | **Cho phép** | Sau cập nhật: `status → submitted` (SRS state diagram) |
| `graded` | **Cấm** | Student **không** sửa link/note; chỉ Teacher có thể chuyển `graded → returned` |

Teacher:

- Chấm: `submitted → graded` (ghi score, feedback_md, graded_by, graded_at).
- Trả bài: `graded → returned` (mở lại cửa sửa link cho Student, vẫn tuân D-01 về deadline).

Student **không bao giờ** được ghi `score`, `feedback_md`, `graded_by`, `graded_at`.

#### Lý do

1. SRS §4.3: “Cho phép update trước khi Teacher chấm (`status = submitted`)” + state `graded → returned → submitted` cho sửa sau khi được trả.
2. Khóa `graded` bảo vệ tính toàn vẹn điểm đã công bố: mọi sửa link sau chấm phải qua hành động **Trả lại** có chủ đích của Teacher.
3. Khớp RLS mục tiêu T01.3 và giả định impact-assessment §4.2.

#### Acceptance criteria (kiểm thử được)

| ID | Tiêu chí | Cách kiểm |
|---|---|---|
| **AC-D02-01** | `status=submitted`: Student cập nhật URL thành công; không tạo row thứ hai (`UNIQUE assignment_id, user_id`) | Integration + DB |
| **AC-D02-02** | `status=returned`: Student cập nhật URL → `status=submitted`, `submitted_at` mới | Integration |
| **AC-D02-03** | `status=graded`: Student UPDATE bị từ chối (`SUBMISSION_LOCKED`); URL/note không đổi | Negative test 3 role |
| **AC-D02-04** | `status=graded`: Teacher `returnSubmission` → `returned`; sau đó Student sửa được (nếu D-01 cho phép) | E2E happy path trả bài |
| **AC-D02-05** | Student không thể UPDATE cột chấm điểm (kể cả khi status=submitted) | RLS + API test |
| **AC-D02-06** | UI Student khi graded: form read-only, CTA “Đã chấm”; khi returned: form mở + hiển thị feedback | UI test / manual checklist |

#### Tác động kỹ thuật

| Lớp | Tác động |
|---|---|
| **Migration** | Enum `submission_status`: `submitted \| graded \| returned`. Không cần bảng history Sprint 1 (SRS: có thể thêm sau). |
| **API** | `submitAssignment`: nếu row tồn tại và `status = graded` → `SUBMISSION_LOCKED`. `returnSubmission` chỉ Teacher/Admin. Transition machine validate server-side. |
| **UI** | Form khóa theo status + copy; Teacher có nút “Trả lại để sửa link”. |
| **RLS** | Student UPDATE: `auth.uid() = user_id AND status IN ('submitted','returned')`. Cột chấm: không grant UPDATE cho role student (column privilege hoặc trigger/`WITH CHECK` + chỉ expose cột được phép qua RPC/server). Teacher UPDATE chấm scoped theo course. |

#### SRS / Backlog amendment

| Tài liệu | Mục tham chiếu | Nội dung amendment |
|---|---|---|
| **SRS v1.2** | §4.3 “Cho phép update…” | Mở rộng: update khi `submitted` **hoặc** `returned`; **cấm** khi `graded`. |
| **SRS v1.2** | §5.2 State diagram | Giữ nguyên chuyển trạng thái; chú thích cạnh `submitted → submitted` và `returned → submitted` là Student update; không có cạnh Student từ `graded`. |
| **Backlog** | T01.3, T02.3, T02.x grade/return, T03.3 | AC bám AC-D02-\*; mã `SUBMISSION_LOCKED`. |

---

### D-03 — Timezone: lưu UTC, hiển thị/nhập Asia/Ho_Chi_Minh

#### Quyết định

| Khía cạnh | Quy tắc |
|---|---|
| **Lưu trữ DB** | Mọi mốc thời gian nghiệp vụ (`due_at`, `submitted_at`, `graded_at`, `created_at`, …) kiểu **`TIMESTAMPTZ`**, giá trị chuẩn hóa **UTC** |
| **So sánh server** | Mọi guard deadline, `is_late` dùng **cùng clock UTC** (Postgres `now()` / `timestamptz`) |
| **UI nhập deadline** | Teacher/Admin nhập datetime theo múi **Asia/Ho_Chi_Minh (UTC+7, không DST)**; client/server **convert → UTC** trước khi ghi |
| **UI hiển thị** | Mọi user-facing datetime format theo **Asia/Ho_Chi_Minh**, kèm chỉ thị rõ (vd. “14/07/2026 23:59 (GMT+7)”) |
| **API wire format** | ISO-8601 với offset hoặc `Z` (UTC); không gửi “naive local” không offset |
| **Không** | Lưu “giờ tường” không offset; không phụ thuộc timezone server Vercel/OS |

#### Lý do

1. SRS dùng `now() > due_at` nhưng không chỉ định TZ; Việt Nam triển khai giáo dục cần UX một múi cố định.
2. UTC trong DB là chuẩn Postgres/Supabase, tránh lệch khi deploy multi-region.
3. Asia/Ho_Chi_Minh không DST → quy tắc convert đơn giản, dễ test.

#### Acceptance criteria (kiểm thử được)

| ID | Tiêu chí | Cách kiểm |
|---|---|---|
| **AC-D03-01** | Teacher nhập `due_at = 2026-07-14 23:59` (UI ghi chú GMT+7) → DB lưu `2026-07-14 16:59:00+00` (hoặc tương đương TIMESTAMPTZ) | Integration assert |
| **AC-D03-02** | Student UI hiển thị cùng instant đó là 23:59 GMT+7, không lệch 7 giờ | UI snapshot / e2e |
| **AC-D03-03** | Guard D-01 đúng quanh ranh giới: 16:58 UTC còn mở; 17:00 UTC đã quá hạn nếu due = 16:59 UTC | Clock mock |
| **AC-D03-04** | Export điểm: cột thời gian thống nhất GMT+7 hoặc ISO có offset (ghi trong spec export) | Checklist export |
| **AC-D03-05** | Không có cột/string deadline “local naive” trong API response schema | Contract test |

#### Tác động kỹ thuật

| Lớp | Tác động |
|---|---|
| **Migration** | `TIMESTAMPTZ` cho mọi timestamp; comment schema: “store UTC; display ICT”. |
| **API** | Helper `toUtc` / `toDisplayIct`; validate incoming ISO có offset. |
| **UI** | `date-fns-tz` / `Temporal` / `Intl` với `timeZone: 'Asia/Ho_Chi_Minh'`; label form Teacher. |
| **RLS** | Không đổi (không phụ thuộc TZ). |

#### SRS / Backlog amendment

| Tài liệu | Mục tham chiếu | Nội dung amendment |
|---|---|---|
| **SRS v1.2** | §2 Schema, §4.3 Late submit | Thêm quy ước TZ: store UTC, display/input `Asia/Ho_Chi_Minh`. |
| **SRS v1.2** | §4.1 / §5.1 UI Assignment | Deadline picker ghi chú múi giờ VN. |
| **Backlog** | T01.1, T02.3, T03.1–T03.3, export | AC bám AC-D03-\*; thêm task con hoặc AC timezone trong form Teacher nếu chưa có. |

---

### D-04 — Notification in-app bắt buộc; email out-of-scope release đầu

#### Quyết định

| Kênh | Release đầu (v1.2 link submission) | Ghi chú |
|---|---|---|
| **In-app notification** (bảng `notifications` + UI chuông/list + Realtime nếu có) | **Bắt buộc** | Thất bại ghi notification phải **quan sát được** (log/metric); **không** rollback submission đã thành công nếu notification fail tách transaction — nhưng phải có retry/outbox hoặc warning vận hành (xem T02.4) |
| **Email** | **Out of scope** | Không implement SMTP/provider; **không** được để thiếu email làm **fail** submit/grade/return |
| **Realtime** | Khuyến nghị nếu scaffold có | Best-effort; không block nghiệp vụ chính |

**Sự kiện in-app tối thiểu (release đầu):**

| Sự kiện | Người nhận | Nội dung gợi ý (VI) |
|---|---|---|
| Student nộp/cập nhật link | Teacher (course) | “{Student} đã nộp link BTVN: {Assignment}” |
| Teacher chấm xong | Student | “Bài “{Assignment}” đã được chấm” |
| Teacher trả bài (`returned`) | Student | “Giáo viên yêu cầu cập nhật link bài “{Assignment}”” |

#### Lý do

1. SRS sequence (§3.3) có “Realtime / Email” như kênh phụ; chốt **email không chặn DoD** giảm phụ thuộc hạ tầng và secrets.
2. In-app đủ cho pilot 1 lớp; email có thể mở epic sau khi có provider + template.
3. Tách kênh: submission success **không** phụ thuộc email → tránh regression “nộp được nhưng 500 vì mail”.

#### Acceptance criteria (kiểm thử được)

| ID | Tiêu chí | Cách kiểm |
|---|---|---|
| **AC-D04-01** | Sau submit thành công: có ≥1 row notification cho Teacher liên quan assignment/course | Integration |
| **AC-D04-02** | Sau grade: Student nhận in-app notification | Integration |
| **AC-D04-03** | Sau return: Student nhận in-app notification | Integration |
| **AC-D04-04** | Tắt/cấu hình thiếu email (không có `SMTP_*` / provider): submit/grade/return **vẫn 2xx/success** | Chaos/config test |
| **AC-D04-05** | Không có code path release đầu **require** gửi email trước khi commit DB nghiệp vụ | Code review / grep gate |
| **AC-D04-06** | UI có nơi xem thông báo in-app (tối thiểu list/read state theo scaffold) | UI checklist |

#### Tác động kỹ thuật

| Lớp | Tác động |
|---|---|
| **Migration** | Bảng `notifications` (id, user_id, type, title/body hoặc payload jsonb, read_at, created_at, ref entity). |
| **API** | `notifyTeacherOnSubmit`, `notifyStudentOnGrade`, `notifyStudentOnReturn` — luôn gọi sau thành công domain; email adapter = no-op/stub. |
| **UI** | Chuông/list; không form “bắt buộc email”. Toast success không phụ thuộc mail. |
| **RLS** | User chỉ SELECT/UPDATE (read) notification của mình; INSERT qua service role / server. |

#### SRS / Backlog amendment

| Tài liệu | Mục tham chiếu | Nội dung amendment |
|---|---|---|
| **SRS v1.2** | §3.3 sequence “Realtime / Email” | Sửa chú thích: **in-app bắt buộc**; email **tùy chọn / post-release**. |
| **SRS v1.2** | §4.2 “Lưu & Gửi thông báo” | “Thông báo” = in-app; không yêu cầu email. |
| **Backlog** | T02.4 (progress + notification), task notification UI | AC in-app; ghi rõ email OOS; không fail flow. |
| **impact-assessment** | §4.3 | Cập nhật: email không bắt buộc. |

---

### D-05 — Dữ liệu file submission cũ (greenfield + legacy)

#### Quyết định

**A. Greenfield (trạng thái workspace hiện tại – baseline T00.1)**

- **Không có** bucket/object/file submission cũ cần xóa.
- Schema khởi tạo **không** tạo `file_paths[]` / Storage policy cho assignment submission.
- Task dọn Storage submission: **N/A** cho môi trường greenfield.

**B. Nhánh legacy (nếu sau này xuất hiện dump/prod v1.1 có file)**

Tuần tự bắt buộc:

1. Backup DB + inventory Storage paths.
2. Migration schema + **backfill** `submission_url` (policy placeholder nếu chỉ có file — ticket riêng khi phát sinh).
3. **Xác minh** (verification checklist): 100% row submission có URL hợp lệ hoặc được đánh dấu exception đã duyệt; app đọc/ghi theo v1.2 ổn định trên staging.
4. **Retention 30 ngày** kể từ thời điểm “migration đã xác minh” (ghi biên bản ngày `verified_at`).
5. Trong 30 ngày: object cũ **read-only**, không xóa tự động.
6. Sau 30 ngày: lập **đề xuất xóa** (số object, dung lượng, phạm vi bucket) → **phê duyệt Stakeholder/PM bằng văn bản**.
7. Chỉ sau phê duyệt mới chạy job xóa; có log audit + khả năng đối chiếu inventory.

**Cấm:** xóa file Storage submission “tiện tay” trong cùng PR migration khi chưa đủ bước 3–6.

#### Lý do

1. Workspace greenfield → tránh scope ảo và rủi ro xóa nhầm.
2. Retention 30 ngày sau verify cho phép rollback/đối chiếu khi phát hiện backfill sai.
3. Xóa có phê duyệt khớp T01.4 và impact-assessment §5 (Stakeholder gate).

#### Acceptance criteria (kiểm thử được)

| ID | Tiêu chí | Cách kiểm |
|---|---|---|
| **AC-D05-01** | Greenfield init: không tồn tại bucket/policy dành riêng submission file trong IaC/migration | Review migration + `hyperframes`/repo audit (grep storage submission) |
| **AC-D05-02** | Tài liệu runbook legacy mô tả đủ 7 bước + retention 30 ngày + cổng phê duyệt | Doc review |
| **AC-D05-03** | Script/job xóa (nếu có trong repo sau này) **default dry-run** và require flag + evidence `approval_id` | Code/contract |
| **AC-D05-04** | Trong 30 ngày retention: không có cron auto-delete submission objects | Config review |

#### Tác động kỹ thuật

| Lớp | Tác động |
|---|---|
| **Migration** | Path G0 (greenfield): không DROP `file_paths`. Path L1 (legacy): tách migration, không gộp xóa Storage. |
| **API** | Không API xóa file submission trên hot path học viên. |
| **UI** | N/A greenfield; Admin tool xóa (nếu có) sau này ngoài release học viên. |
| **RLS / Storage** | Không tạo policy upload submission; document “cấm signed URL bài nộp”. |

#### SRS / Backlog amendment

| Tài liệu | Mục tham chiếu | Nội dung amendment |
|---|---|---|
| **SRS v1.2** | §1.1, §6.1 Migration, §6.3 DoD “Không còn file…Storage từ submission” | Làm rõ: greenfield = không tạo; legacy = retention 30 ngày sau verify + xóa có duyệt. |
| **Backlog** | T01.4, T00.1 rollback | AC: không xóa Storage trong Sprint 1 greenfield; runbook legacy tham chiếu D-05. |

---

### D-06 — Assignment `unpublished` với Student

#### Quyết định

Với vai trò **Student** (kể cả đã enroll course):

| Hành vi | `published` / đã publish | `unpublished` (hoặc `is_published = false` / `published_at IS NULL` — thống nhất tên cột ở T01.1) |
|---|---|---|
| Xuất hiện trong danh sách assignment của course | Có | **Không** |
| Deep-link / mở chi tiết assignment | Có | **404 hoặc 403** (cùng contract: không lộ đề) |
| Nộp / cập nhật submission | Theo D-01, D-02 | **Cấm** (`ASSIGNMENT_UNPUBLISHED`) |
| Thấy submission/điểm của assignment đó | Có (nếu đã publish và có quan hệ) | **Không** qua UI/API student |

Teacher/Admin: vẫn thấy và sửa assignment unpublished (soạn thảo).

**Publish** là điều kiện tiên quyết **trước** các guard deadline/enrollment ở lớp Student.

#### Lý do

1. Tránh lộ đề bài DOCX/MD khi giáo viên còn soạn.
2. SRS §5.1 / UC13 tạo assignment với cấu hình; hành vi “chưa publish” là lỗ hổng thường gặp nếu chỉ check enroll.
3. Impact-assessment §3.1 đã liệt kê guard `assignment published` — T00.2 chốt thành bắt buộc có AC.

#### Acceptance criteria (kiểm thử được)

| ID | Tiêu chí | Cách kiểm |
|---|---|---|
| **AC-D06-01** | Student list assignments: không chứa item unpublished | Integration + UI |
| **AC-D06-02** | Student gọi `submitAssignment(unpublishedId, …)` → lỗi `ASSIGNMENT_UNPUBLISHED`; không có row submission | Negative API |
| **AC-D06-03** | Student GET detail unpublished → không 200 kèm nội dung đề | API/UI |
| **AC-D06-04** | Teacher list/detail unpublished: thành công | Role test |
| **AC-D06-05** | Sau khi Teacher publish: Student thấy và nộp được (các guard khác thỏa) | E2E |
| **AC-D06-06** | RLS/policy: Student SELECT assignments chỉ `published` (hoặc equivalent) | SQL policy test |

#### Tác động kỹ thuật

| Lớp | Tác động |
|---|---|
| **Migration** | Cột publish trên `assignments` (boolean hoặc `published_at`). Index lọc published theo course. |
| **API** | Guard đầu `submitAssignment` / loaders student. |
| **UI** | Student nav chỉ data đã filter; Teacher có badge “Nháp / Chưa publish”. |
| **RLS** | Student: `SELECT` assignments WHERE published; submissions chỉ join assignment visible. Teacher: full theo course own. |

#### SRS / Backlog amendment

| Tài liệu | Mục tham chiếu | Nội dung amendment |
|---|---|---|
| **SRS v1.2** | §3.1 UC19, §5.1 UC13 | Bổ sung precondition: assignment phải published với Student. |
| **SRS v1.2** | §2.3 RLS | Student không đọc assignment unpublished. |
| **Backlog** | T01.3, T02.3, T03.1 list/detail Student | AC bám AC-D06-\*. |

---

## 3. Ma trận ưu tiên guard (thứ tự kiểm tra server – `submitAssignment`)

Thứ tự khuyến nghị (fail-fast, thông báo đúng nguyên nhân):

1. Authenticated?
2. Assignment tồn tại?
3. **Published?** (D-06) → `ASSIGNMENT_UNPUBLISHED`
4. Student enrolled (và còn quyền học phần)?
5. **Cửa sổ nộp / allow_late?** (D-01) → `DEADLINE_CLOSED`
6. **Status cho phép update?** (D-02) → `SUBMISSION_LOCKED` (khi đã có row `graded`)
7. Validate URL/note (Zod + DB CHECK)
8. UPSERT + `is_late` + `submitted_at`
9. Progress completed (best-effort / cùng unit of work theo T02.4)
10. In-app notification (D-04) — không phụ thuộc email

---

## 4. Bảng mã lỗi nghiệp vụ (chuẩn hóa)

| Code | HTTP gợi ý | Khi nào | User message (VI gợi ý) |
|---|---|---|---|
| `UNAUTHENTICATED` | 401 | Chưa đăng nhập | Phiên đăng nhập không hợp lệ. |
| `FORBIDDEN` | 403 | Sai role / không own | Bạn không có quyền thực hiện thao tác này. |
| `ASSIGNMENT_NOT_FOUND` | 404 | Sai id | Không tìm thấy bài tập. |
| `ASSIGNMENT_UNPUBLISHED` | 403/404 | D-06 | Bài tập chưa được mở cho học sinh. |
| `NOT_ENROLLED` | 403 | Chưa enroll | Bạn chưa tham gia khóa học này. |
| `DEADLINE_CLOSED` | 409/422 | D-01 | Đã hết hạn nộp bài. |
| `SUBMISSION_LOCKED` | 409/422 | D-02 graded | Bài đã chấm; không thể sửa link. Liên hệ giáo viên nếu cần trả bài. |
| `VALIDATION_ERROR` | 422 | URL/note | Theo field Zod tiếng Việt. |

---

## 5. Ảnh hưởng chéo tới migration / API / UI / RLS (tổng hợp)

| Hạng mục | D-01 | D-02 | D-03 | D-04 | D-05 | D-06 |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Migration schema | ✓ | ✓ | ✓ | ✓ | ✓ (N/A xóa GF) | ✓ |
| Server actions domain | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| RLS policies | gián tiếp | ✓ | — | ✓ | Storage N/A | ✓ |
| UI Student | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| UI Teacher | ✓ (badge) | ✓ (return) | ✓ (picker) | — | — | ✓ (publish) |
| Notification | — | — | — | ✓ | — | — |
| Storage cleanup | — | — | — | — | ✓ | — |
| Test AC | AC-D01 | AC-D02 | AC-D03 | AC-D04 | AC-D05 | AC-D06 |

---

## 6. SRS amendment checklist (khi cập nhật bản SRS chính thức)

| # | Mục SRS v1.2 | Hành động |
|---|---|---|
| 1 | §3.1 UC19 | Precondition published; nhánh deadline/allow_late; cấm update khi graded |
| 2 | §3.2 Flowchart | Node published + deadline + status |
| 3 | §3.3 Sequence | In-app notify; email ghi chú OOS |
| 4 | §4.1 UI Student | Badge trễ; form khóa theo status/deadline/publish |
| 5 | §4.2 UI Teacher | Return path; timezone label |
| 6 | §4.3 Business Rules | Thay/ghi đè late + update rules theo D-01, D-02; TZ D-03 |
| 7 | §2 Schema / §2.3 RLS | TIMESTAMPTZ; published visibility; student update status set |
| 8 | §5.1 UC13 | Publish flag; due_at ICT input |
| 9 | §5.2 State | Chú thích khóa graded với Student |
| 10 | §6.1–6.3 | Migration greenfield; legacy retention 30d + approval; DoD notification |

*Việc sửa file `.docx` SRS có thể là task tài liệu riêng; **decision log này là nguồn sự thật** cho dev cho đến khi SRS được revise.*

---

## 7. Backlog amendment checklist (tham chiếu `task.md` – không sửa file trong T00.2)

| Task | Bổ sung AC / ghi chú từ T00.2 |
|---|---|
| **T01.1** | `due_at`/`submitted_at` TIMESTAMPTZ; `allow_late`; publish column; không `file_paths` greenfield |
| **T01.2** | Giữ enum status; unique pair |
| **T01.3** | Student UPDATE chỉ `submitted\|returned`; SELECT assignment published; không ghi grade cols |
| **T01.4** | Không xóa Storage GF; legacy theo D-05 |
| **T02.3** | Guard thứ tự §3; mã lỗi §4; `is_late` theo D-01 |
| **T02.4** | In-app bắt buộc; email no-op; không fail submit vì mail |
| **T03.x Student form** | UI deadline/allow_late/status/published theo D-01,02,03,06 |
| **T03.x Teacher** | Return; ICT picker; publish control |
| **Tests** | Bộ AC-D01 … AC-D06 là checklist QA P0 |

*Theo quy ước vận hành: cập nhật checkbox `task.md` / nhật ký `bao_cao_task.md` do PM sau nghiệm thu — agent T00.2 **không** tự sửa hai file đó trừ khi được giao.*

---

## 8. Phụ thuộc và rủi ro còn lại

| ID | Rủi ro | Mức | Hướng xử lý |
|---|---|---|---|
| R-T002-1 | SRS `.docx` chưa revise → dev đọc SRS cũ | TB | Decision log thắng cho 6 mục; PM schedule amend SRS |
| R-T002-2 | Tên cột publish (`is_published` vs `published_at`) chưa đặt tên cuối | Thấp | Chốt trong T01.1; hành vi D-06 không đổi |
| R-T002-3 | Notification fail im lặng | TB | T02.4: log + metric; optional outbox |
| R-T002-4 | Deep-link unpublished trả 404 vs 403 (enumeration) | Thấp | Ưu tiên **404** đồng nhất “not found” với student |
| R-T002-5 | Legacy file xuất hiện đột ngột | TB | Chỉ mở path L1 + D-05; không xóa trong hot sprint |

**Đã giảm so với T00.1:** R2 (deadline/graded/update/timezone/email/cleanup) — **đã chốt** trong tài liệu này.

---

## 9. Definition of Done – Task T00.2

- [x] Sáu nhóm quy tắc mơ hồ có quyết định rõ (D-01 … D-06).
- [x] Mỗi quyết định có lý do + AC kiểm thử được.
- [x] Có mục tác động Migration / API / UI / RLS.
- [x] Có tham chiếu SRS amendment + backlog amendment.
- [x] Tài liệu lưu tại `docs/decision-log.md`.
- [ ] PM nghiệm thu điểm > 90 (quy trình `bao_cao_task.md`).
- [ ] (Follow-up) Cập nhật chính thức SRS docx + tick T00.2 trên `task.md` sau khi PM duyệt.

---

## 10. Lịch sử thay đổi tài liệu

| Phiên bản | Ngày | Tác giả | Mô tả |
|---|---|---|---|
| 1.0 | 14/07/2026 | Grok CLI (T00.2) | Chốt D-01…D-06 theo quyết định PM; AC + impact + amendment refs |

---

*Tài liệu thuộc task **T00.2**. Nguồn sự thật cho các quy tắc đã từng đánh dấu TBD trong T00.1. Implement T01+ phải bám AC trong file này.*
