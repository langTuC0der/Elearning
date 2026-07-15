# E-Learning v1.2 (nộp BTVN bằng link)

Greenfield baseline: **Next.js 15** (App Router) + **TypeScript strict** + **ESLint** + **Supabase** (Postgres). Submission là **link-only** — không lưu file bài nộp lên Storage.

Tài liệu nghiệp vụ: `docs/`, `task.md`, `SRS_Elearning_v1.2_Toi_uu_Nop_BTVN_Bang_Link.docx`.

## Yêu cầu

- Node.js 20+ (khuyến nghị)
- npm 10+
- (Tuỳ chọn) [Supabase CLI](https://supabase.com/docs/guides/cli) để chạy migration local

## Cài đặt local

```bash
npm install
cp .env.example .env.local
# Điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000).

## Biến môi trường

| Biến | Client? | Mô tả |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Có | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Có | Anon/public key (RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Không** | Service role — chỉ server |
| `NEXT_PUBLIC_SITE_URL` | Có | URL app (Auth redirect) |

Không commit `.env.local` hay secret thật. Chỉ `.env.example` (placeholder) được theo dõi.

## Database / migration

Schema khởi tạo (T01.1): `supabase/migrations/20260714000001_init_schema.sql`

- Bảng: `profiles`, `courses`, `course_members`, `assignments`, `submissions`, `progress`, `notifications`
- `submissions`: `submission_url TEXT NOT NULL`, `note` nullable, `status` ∈ `submitted|graded|returned`, **không** `file_paths` / `content_text`
- Seed synthetic (email `*.example.local`, URL `example.com`) — không dữ liệu người thật

### Chạy migration với Supabase CLI

```bash
# Lần đầu trong repo (nếu chưa có config.toml)
npx supabase init   # chỉ khi cần; giữ nguyên thư mục migrations/

# Local stack
npx supabase start
npx supabase db reset   # apply mọi file trong supabase/migrations/ + seed trong migration

# Hoặc gắn project remote
npx supabase link --project-ref <your-ref>
npx supabase db push
```

### Ghi chú Auth + seed

Khi Postgres có schema `auth` và FK `profiles.id → auth.users`, migration **bỏ qua** seed profile (tránh vi phạm FK). Tạo user Auth trước, rồi seed membership/assignment thủ công hoặc script local.

Khi chạy migration trên Postgres **không** có `auth.users`, seed synthetic đầy đủ được chèn (idempotent theo UUID cố định).

## Scripts

| Lệnh | Mục đích |
|---|---|
| `npm run dev` | Dev server (Turbopack) |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm run start` | Chạy build production |

## Phạm vi đã triển khai (MVP)

- **T01.1–T01.4**: schema, UNIQUE/CHECK, RLS, link-only (không Storage submission)
- **T02**: Supabase clients, Zod domain, submit / grade / return server actions
- **T03–T04**: Auth shell, Student nộp link, Teacher chấm/trả, notifications in-app
- **Tests**: `npm test` (Vitest unit+integration), `npm run test:e2e:smoke` (Playwright), `npm run test:sql` (Docker/Supabase), `npm run verify`

### Demo local nhanh

1. Bật Docker Desktop → `npx supabase start` → `npx supabase db reset`
2. Copy keys từ `npx supabase status` vào `.env.local`
3. `npm run dev` → đăng ký Teacher + Student → thêm `course_members` / assignment (hoặc Studio)
4. Student nộp link → Teacher chấm tại `/teacher`

## Rollback (dev)

Local: `npx supabase db reset` hoặc drop schema public tables theo thứ tự phụ thuộc. Production: snapshot trước khi `db push`.
