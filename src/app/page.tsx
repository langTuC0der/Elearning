import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
        <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
          E-Learning v1.2
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Nộp bài tập bằng link
        </h1>
        <p className="text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
          Student dán một URL HTTP(S) (GitHub, Replit, Drive…). Teacher mở link,
          chấm điểm, phản hồi Markdown hoặc trả bài để cập nhật. Không lưu file
          bài nộp lên Storage.
        </p>
        <ul className="list-inside list-disc space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
          <li>Một submission chính thức / assignment / student</li>
          <li>RLS + constraint DB bảo vệ ownership và dữ liệu</li>
          <li>Thông báo in-app khi nộp / chấm / trả bài</li>
        </ul>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/login"
            className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Đăng nhập
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Vào ứng dụng
          </Link>
        </div>
        <p className="text-xs text-zinc-500">
          Stack: Next.js 15 · Supabase · TypeScript · Zod
        </p>
      </main>
    </div>
  );
}
