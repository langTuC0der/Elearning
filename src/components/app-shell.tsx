import Link from "next/link";
import { signOut } from "@/lib/actions/auth";
import type { AppRole, Profile } from "@/lib/supabase/types";
import { Button } from "@/components/ui";

export function AppShell({
  profile,
  email,
  unreadCount = 0,
  children,
}: {
  profile: Profile | null;
  email?: string;
  unreadCount?: number;
  children: React.ReactNode;
}) {
  const role: AppRole = profile?.role ?? "student";

  const links = [
    { href: "/dashboard", label: "Tổng quan" },
    { href: "/courses", label: "Khóa học" },
    ...(role === "teacher" || role === "admin"
      ? [{ href: "/teacher", label: "Chấm bài" }]
      : []),
    { href: "/notifications", label: `Thông báo${unreadCount > 0 ? ` (${unreadCount})` : ""}` },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <header className="border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="text-sm font-semibold tracking-tight">
              E-Learning v1.2
            </Link>
            <nav className="flex flex-wrap gap-1" aria-label="Chính">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-md px-2.5 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <div className="text-right">
              <p className="font-medium">{profile?.full_name || email}</p>
              <p className="text-xs capitalize text-zinc-500">{role}</p>
            </div>
            <form action={signOut}>
              <Button type="submit" variant="ghost">
                Đăng xuất
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
