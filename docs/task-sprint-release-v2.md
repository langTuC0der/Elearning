# Task Sprint Release v2 — E-Learning Link Submission

| Thuộc tính | Giá trị |
|---|---|
| **Nguồn** | SRS v1.2 (14/07/2026), decision-log D-01…D-06, DoD §6.3 |
| **Ngày lập** | 2026-07-15 |
| **Phạm vi** | Phần còn thiếu sau MVP core (T00–T04.2, tests SQL) |
| **Mục tiêu** | Đóng DoD release: export link, UX SRS 4.1–4.2, Markdown an toàn, filter teacher, audit/docs, E2E full |

## Hiện trạng (đã có)

- Schema link-only + UNIQUE/CHECK + RLS + Auth shell
- Student submit/update; Teacher grade/return; notifications in-app
- Unit/integration 38; SQL constraints + RLS matrix; E2E smoke

## Backlog mới

| ID | Task | Prio | Status | SRS ref |
|---|---|---|---|---|
| **S2.1** | Export điểm CSV/XLSX-safe với cột Link clickable + chống formula injection | P0 | [x] | §5.1 Export, DoD |
| **S2.2** | Student: nút Copy URL, badge domain gợi ý, polish trạng thái | P0 | [x] | §4.1 |
| **S2.3** | Render feedback Markdown an toàn (XSS-safe) | P0 | [x] | §4.2, §5.3 security |
| **S2.4** | Teacher list: lọc status / is_late / search | P1 | [x] | §4.2 |
| **S2.5** | Audit log tối thiểu (submit/grade/return) + release runbook | P0 | [x] | §6.3, T05.4–5 |
| **S2.6** | Full E2E submit→grade + cập nhật báo cáo nghiệm thu | P0 | [x] | §6.1 Test — PASS 2026-07-15 |
| **S2.7** | (Out of sprint) v1.1 regression / Admin CRUD / Quiz… | P1 | BLOCKED | §5 giữ nguyên v1.1 |

## Acceptance S2.1

- Teacher export assignment → file CSV UTF-8 BOM
- Cột: Student, Email, Link, SubmittedAt(ICT), Status, Late, Score, Feedback
- Cell bắt đầu bằng `=`, `+`, `-`, `@` được escape
- Chỉ data thuộc course teacher dạy

## Acceptance S2.2

- Nút Copy link hoạt động; `noopener noreferrer` trên external link
- Badge “Nộp trễ” / status rõ; CTA “Cập nhật link” khi returned

## Acceptance S2.3

- Feedback MD không thực thi script; hiển thị bold/list/code cơ bản

## Acceptance S2.4

- Query param `?status=&late=` lọc danh sách

## Acceptance S2.5

- Bảng hoặc log structured cho action submit/grade/return
- `docs/release-runbook.md` migration/rollback/env

## Acceptance S2.6

- `RUN_E2E_FULL=1` pass với seed; report cập nhật
