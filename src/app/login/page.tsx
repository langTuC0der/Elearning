import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { Card } from "@/components/ui";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next && params.next.startsWith("/") ? params.next : "/dashboard";

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-12 dark:bg-zinc-950">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <Link href="/" className="text-sm text-indigo-600 hover:underline">
            ← Trang chủ
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">
            E-Learning v1.2
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Đăng nhập để nộp bài bằng link hoặc chấm bài.
          </p>
        </div>
        <Card>
          <LoginForm next={next} />
        </Card>
      </div>
    </div>
  );
}
