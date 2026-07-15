# Backlog triển khai E-Learning v1.2 - Nộp bài tập bằng Link

## 1. Phạm vi và giả định

- Nguồn: `SRS_Elearning_v1.2_Toi_uu_Nop_BTVN_Bang_Link.docx`, ngày 14/07/2026.
- Stack được nêu trong SRS: Next.js 15, Supabase, Vercel.
- Thay đổi trọng tâm: thay hoàn toàn luồng nộp Assignment bằng upload file thành nộp một URL, kèm ghi chú tùy chọn.
- Các phần Auth, Admin CRUD, Course, Session, Progress, Analytics, Quiz, video YouTube, MD-to-DOCX và PPTX được SRS nói là giữ nguyên v1.1. Không có SRS v1.1 trong workspace, nên chỉ tạo task rà soát/tích hợp cho các phần này; không tự suy diễn yêu cầu chi tiết.

## 2. Mục tiêu phát hành (Release goal)

Student nộp hoặc cập nhật link bài làm hợp lệ; hệ thống lưu một submission chính thức cho mỗi assignment/student, xác định nộp trễ, đánh dấu progress hoàn thành và thông báo cho Teacher. Teacher mở link, chấm điểm, phản hồi Markdown hoặc trả bài để Student sửa link. Không còn lưu file bài nộp vào Supabase Storage.

## 3. Vai trò và luồng trạng thái

| Vai trò | Quyền trong phạm vi thay đổi |
|---|---|
| Student | Tạo/cập nhật link của chính mình, xem trạng thái, điểm và phản hồi |
| Teacher | Xem và chấm các bài thuộc course mình dạy; trả bài yêu cầu sửa link |
| Admin | Toàn quyền theo RLS hiện có |

`submitted -> graded -> returned -> submitted`; riêng `submitted -> submitted` khi Student cập nhật link trước lúc chấm.

## 4. Backlog chi tiết

### EPIC-00 - Khởi động và làm rõ yêu cầu

- [x] **T00.1 - Phân tích tác động và baseline mã nguồn**  
  Owner: PM + Tech Lead | Ưu tiên: P0 | Phụ thuộc: Không  
  Rà soát schema, Storage bucket, API/server action, các component upload, RLS, notification, progress và export điểm đang có. Lập danh sách file/luồng chịu ảnh hưởng và kế hoạch rollback migration.
  - Hoàn thành khi: có impact assessment được Tech Lead duyệt; không bỏ sót điểm tích hợp upload cũ.

- [x] **T00.2 - Chốt các quy tắc còn mơ hồ**  
  Owner: PM + Stakeholder | Ưu tiên: P0 | Phụ thuộc: T00.1  
  Xác nhận: có cho nộp sau khi `allow_late=false` không; có cho sửa link sau `graded` hay không; định nghĩa quá hạn/timezone; nội dung notification/email; yêu cầu xoá dữ liệu file cũ; hành vi assignment chưa publish.
  - Hoàn thành khi: quyết định được ghi thành acceptance criteria và cập nhật SRS/backlog.

- [ ] **T00.3 - Thu thập SRS v1.1 và đối chiếu regression scope**  
  Owner: PM | Ưu tiên: P1 | Phụ thuộc: Không  
  Lấy tài liệu v1.1, lập ma trận các tính năng không đổi nhưng bị ảnh hưởng gián tiếp bởi thay đổi submissions (đặc biệt export, analytics, notification, component chung).
  - Hoàn thành khi: có regression checklist được QA chấp thuận.

### EPIC-01 - Database, migration và bảo mật Supabase

- [x] **T01.1 - Thiết kế migration submissions**  
  Owner: Backend | Ưu tiên: P0 | Phụ thuộc: T00.1, T00.2  
  Tạo migration thay `file_paths[]` bằng `submission_url TEXT NOT NULL`, thêm `note TEXT NULL`; bảo toàn các cột `submitted_at`, `score`, `feedback_md`, `graded_by`, `graded_at`, `status`, `is_late` theo SRS.
  - Hoàn thành khi: migration chạy được trên DB trống và DB có dữ liệu; có phương án xử lý bản ghi cũ không có URL trước khi áp dụng `NOT NULL`.

- [x] **T01.2 - Thêm constraint và index**  
  Owner: Backend | Ưu tiên: P0 | Phụ thuộc: T01.1  
  Thêm `UNIQUE (assignment_id, user_id)`, `CHECK (submission_url ~* '^https?://')`, giới hạn URL 2048 ký tự và note 500 ký tự (constraint DB nếu phù hợp); kiểm tra/giữ enum `submitted`, `graded`, `returned`.
  - Hoàn thành khi: DB từ chối URL sai, bản ghi trùng và dữ liệu vượt giới hạn; upsert theo cặp assignment/student hoạt động.

- [x] **T01.3 - Cập nhật RLS và phân quyền dữ liệu**  
  Owner: Backend + Security reviewer | Ưu tiên: P0 | Phụ thuộc: T01.1  
  Xác nhận policy: Student chỉ INSERT/UPDATE/SELECT submission của bản thân; Teacher chỉ SELECT/UPDATE (điểm, feedback, status) submissions thuộc course mình dạy; Admin full access. Ngăn Student ghi `score`, `feedback_md`, `graded_by`, `graded_at` hoặc chỉnh bài đã chấm nếu quyết định T00.2 không cho phép.
  - Hoàn thành khi: test bằng ba role chứng minh truy cập trái phép bị từ chối.

- [x] **T01.4 - Ngừng Storage cho assignment submission**  
  Owner: Backend/DevOps | Ưu tiên: P0 | Phụ thuộc: T00.1  
  Gỡ endpoint, signed URL, policy bucket và lifecycle chỉ phục vụ upload submission; không ảnh hưởng tài liệu Assignment DOCX/MD hoặc upload PPTX đang còn dùng. Thực hiện dọn file cũ chỉ sau khi Stakeholder duyệt ở T00.2.
  - Hoàn thành khi: không có request upload/download submission trong code hoặc runtime; các upload ngoài phạm vi vẫn hoạt động.

### EPIC-02 - Domain, API và server actions

- [x] **T02.1 - Cập nhật TypeScript types và DTO**  
  Owner: Full-stack | Ưu tiên: P0 | Phụ thuộc: T01.1  
  Thay mọi tham chiếu `file_paths`/payload upload bằng `submission_url` và `note`; cập nhật type generated từ Supabase nếu dự án dùng type generation.
  - Hoàn thành khi: build/type-check không còn tham chiếu submission upload cũ.

- [x] **T02.2 - Xây dựng validation schema**  
  Owner: Full-stack | Ưu tiên: P0 | Phụ thuộc: T02.1  
  Dùng Zod: URL hợp lệ, bắt đầu bằng `http://` hoặc `https://`, tối đa 2048 ký tự; note tùy chọn, tối đa 500 ký tự. Chia sẻ schema giữa client và server, chuẩn hoá thông báo lỗi tiếng Việt.
  - Hoàn thành khi: client và server cho cùng kết quả với URL trống/sai scheme/quá dài và note quá dài.

- [x] **T02.3 - Server action/API nộp hoặc cập nhật link**  
  Owner: Full-stack | Ưu tiên: P0 | Phụ thuộc: T01.2, T01.3, T02.2  
  Triển khai `submitAssignment(assignmentId, url, note)`: xác thực đăng nhập/enrollment/publication/cửa sổ nộp, tính `is_late`, UPSERT submission với `status=submitted`, cập nhật `submitted_at`; trả lỗi nghiệp vụ rõ ràng.
  - Hoàn thành khi: mỗi Student chỉ có một submission chính thức và cập nhật link không tạo bản ghi mới.

- [x] **T02.4 - Cập nhật progress và notification**  
  Owner: Full-stack | Ưu tiên: P0 | Phụ thuộc: T02.3  
  Khi nộp thành công, đặt progress của Assignment là `completed`; tạo notification cho Teacher có bài cần chấm, kết nối realtime/email nếu hệ thống hiện có hỗ trợ. Đổi copy thành “Đã nộp link bài làm thành công”.
  - Hoàn thành khi: transaction/error handling không tạo trạng thái nộp thành công nhưng thiếu progress/notification mà không được phát hiện; Teacher nhận đúng thông báo.

- [x] **T02.5 - Server action/API chấm và trả bài**  
  Owner: Full-stack | Ưu tiên: P0 | Phụ thuộc: T01.3, T02.1  
  Teacher lưu điểm, feedback Markdown, `graded_by`, `graded_at`, `status=graded`; hỗ trợ `status=returned` để yêu cầu Student cập nhật link và gửi notification cho Student.
  - Hoàn thành khi: chỉ Teacher sở hữu course mới chấm/trả bài được; các mốc thời gian và trạng thái chính xác.

### EPIC-03 - UI Student

- [x] **T03.1 - Thay FileUploader bằng form URL**  
  Owner: Frontend | Ưu tiên: P0 | Phụ thuộc: T02.2, T02.3  
  Hiển thị input lớn “Dán link bài làm (GitHub, Replit, Drive…)”, placeholder GitHub, textarea ghi chú và nút “Nộp bài”. Xoá điều khiển upload/file-type/size khỏi flow Assignment.
  - Hoàn thành khi: Student không thấy hoặc không thể gọi luồng upload file cho Assignment.

- [x] **T03.2 - Trải nghiệm validate và kiểm tra link**  
  Owner: Frontend | Ưu tiên: P1 | Phụ thuộc: T03.1  
  Hiển thị validation inline; thêm nút “Kiểm tra link” mở URL hợp lệ trong tab mới với biện pháp an toàn (`noopener noreferrer`). Domain gợi ý chỉ mang tính khuyến nghị, không chặn domain HTTPS hợp lệ.
  - Hoàn thành khi: link không hợp lệ không mở/submit được; link hợp lệ mở tab mới đúng cách.

- [x] **T03.3 - Hiển thị submission sau khi nộp**  
  Owner: Frontend | Ưu tiên: P0 | Phụ thuộc: T02.3  
  Hiển thị URL click được, nút copy, thời gian nộp, trạng thái `Đã nộp`/`Nộp trễ`, điểm/feedback khi đã chấm. Đổi CTA thành “Cập nhật link” khi được phép sửa.
  - Hoàn thành khi: dữ liệu hiển thị khớp DB và copy URL hoạt động trên desktop/mobile.

- [x] **T03.4 - Xử lý deadline, returned và lỗi**  
  Owner: Frontend | Ưu tiên: P0 | Phụ thuộc: T00.2, T03.3  
  Hiển thị/khóa form theo deadline và `allow_late`; nếu được nộp trễ thì gắn badge “Nộp trễ”; khi `returned`, hiển thị feedback và CTA cập nhật link. Có loading, retry và toast thành công/thất bại.
  - Hoàn thành khi: mọi nhánh deadline/trạng thái đều có hành vi rõ, không cho thao tác trái business rule.

### EPIC-04 - UI Teacher và export

- [x] **T04.1 - Danh sách submissions cho Teacher**  
  Owner: Frontend | Ưu tiên: P0 | Phụ thuộc: T02.1, T02.3  
  Hiển thị Student, Link clickable, thời gian, status, is_late và điểm. Link mở tab mới an toàn; tối ưu cho danh sách dài (phân trang/lọc nếu module hiện có hỗ trợ).
  - Hoàn thành khi: Teacher chỉ thấy bài thuộc course của mình và có thể mở đúng link.

- [x] **T04.2 - Form chấm bài**  
  Owner: Frontend | Ưu tiên: P0 | Phụ thuộc: T02.5  
  Cung cấp nhập điểm, feedback Markdown, nút “Lưu & Gửi thông báo” và hành động “Trả lại”. Validate điểm theo `max_score` của Assignment; render Markdown an toàn khi xem feedback.
  - Hoàn thành khi: lưu/returned phản ánh tức thì trên danh sách và Student nhận thông báo.

- [x] **T04.3a - Notifications UI (in-app)**  
  Owner: Frontend | Ưu tiên: P1 | Phụ thuộc: T02.4  
  List/read/deep-link in-app notifications (D-04).  
  - Hoàn thành khi: user chỉ thấy notification của mình; đánh dấu đã đọc hoạt động.

- [x] **T04.3 - Cập nhật export điểm**  
  Owner: Backend + Frontend | Ưu tiên: P1 | Phụ thuộc: T02.1  
  Thêm cột “Link bài làm”; với Excel hỗ trợ hyperlink, tạo link click được. Kiểm tra không làm hỏng format/logic export hiện có.
  - Hoàn thành khi: file export có URL đúng cho mọi submission và mở được trong Excel-compatible viewer.
  - **Done (S2.1):** CSV UTF-8 BOM, cột Link, escape formula injection, `ExportGradesButton`.

### EPIC-05 - Chất lượng, bảo mật và phát hành

- [ ] **T05.1 - Unit/integration tests domain**  
  Owner: QA + Full-stack | Ưu tiên: P0 | Phụ thuộc: EPIC-01, EPIC-02  
  Test Zod, deadline/late, UPSERT, chuyển trạng thái, quyền 3 role, dữ liệu bị giả mạo và rollback/error handling.
  - Hoàn thành khi: test suite pass; các tình huống P0 có automated coverage.

- [ ] **T05.2 - E2E tests luồng chính**  
  Owner: QA | Ưu tiên: P0 | Phụ thuộc: EPIC-03, EPIC-04  
  Tối thiểu: Student nộp link đúng; URL sai; nộp trễ được phép; nộp trễ không được phép; cập nhật link trước chấm; Teacher chấm; Teacher trả bài; Student nộp lại; phân quyền Student/Teacher/Admin.
  - Hoàn thành khi: tất cả kịch bản pass trên staging.

- [ ] **T05.3 - Security & accessibility review**  
  Owner: Security + QA | Ưu tiên: P0 | Phụ thuộc: EPIC-03, EPIC-04  
  Kiểm tra RLS trực tiếp, URL scheme injection, `target=_blank`, XSS trong feedback Markdown, giới hạn input, keyboard/label/error message và responsive UI.
  - Hoàn thành khi: không còn finding Critical/High; P1 có ticket và hạn xử lý.

- [ ] **T05.4 - Regression các module kế thừa**  
  Owner: QA | Ưu tiên: P1 | Phụ thuộc: T00.3  
  Test Assignment creation (MD-to-DOCX, due date, max score, allow late), Auth, Course/Session/Progress, Analytics, Admin CRUD, Quiz Excel, YouTube, PPTX theo checklist v1.1.
  - Hoàn thành khi: regression checklist được ký nhận hoặc lỗi được phân loại/release-blocker rõ ràng.

- [ ] **T05.5 - Tài liệu, quan sát và release**  
  Owner: PM + DevOps + Tech Lead | Ưu tiên: P0 | Phụ thuộc: T05.1-T05.4  
  Cập nhật SRS/ERD/Mermaid/use case, runbook migration/rollback, release note, dashboard lỗi submit và audit log. Deploy staging, UAT với một lớp thực hành, theo dõi feedback, sau đó production.
  - Hoàn thành khi: UAT sign-off, migration có backup/rollback đã diễn tập, monitoring hoạt động và release note được phát hành.

## 5. Lộ trình gợi ý

| Sprint | Mục tiêu | Task chính |
|---|---|---|
| Sprint 0 | Chốt phạm vi và rủi ro | T00.1-T00.3 |
| Sprint 1 | Nền tảng dữ liệu và bảo mật | T01.1-T01.4, T02.1-T02.2 |
| Sprint 2 | Hoàn tất luồng nộp bài | T02.3-T02.4, T03.1-T03.4 |
| Sprint 3 | Chấm bài, export và chất lượng | T02.5, T04.1-T04.3, T05.1-T05.4 |
| Sprint 4 | UAT và phát hành | T05.5 |

## 6. Definition of Done cấp release

- Student chỉ có form nộp link, không còn upload file cho Assignment.
- URL bắt buộc hợp lệ `http(s)`, giới hạn 2048 ký tự; note tối đa 500 ký tự; validation chạy cả client và server.
- Mỗi Student có đúng một submission trên một Assignment và chỉ được update theo quy tắc đã chốt.
- Teacher mở được link, chấm điểm, phản hồi và trả bài bình thường.
- Nộp trễ, progress và thông báo hoạt động đúng; RLS được kiểm chứng cho Student/Teacher/Admin.
- Không còn file submission mới được lưu trên Supabase Storage; upload hợp lệ ngoài phạm vi không bị ảnh hưởng.
- Test unit/integration/E2E và regression pass trên staging; UAT pilot một lớp được chấp thuận.
- Migration, SRS, Mermaid, release note và runbook rollback đã cập nhật.

## 7. Rủi ro cần quản lý

| Rủi ro | Giảm thiểu |
|---|---|
| Migration làm mất dữ liệu submission cũ | Backup, audit dữ liệu, migration nhiều bước và rollback đã diễn tập |
| URL công khai nhưng nội dung bị xoá/đổi quyền | Thông báo rõ Teacher cần kiểm tra quyền truy cập; lưu URL và timestamp/audit |
| Link độc hại hoặc tab-nabbing | Chỉ cho HTTP(S), mở external link với `noopener noreferrer`, cảnh báo external domain nếu cần |
| RLS chỉ kiểm tra UI nhưng bị bypass qua API | Test trực tiếp bằng Supabase role/token và giới hạn cột cập nhật |
| SRS v1.1 thiếu làm sót regression | Thu thập v1.1 trước Sprint 1 và dùng checklist T00.3 |
