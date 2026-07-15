"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Label } from "@/components/ui";

export function TeacherFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const status = params.get("status") ?? "";
  const late = params.get("late") ?? "";
  const q = params.get("q") ?? "";

  function update(next: Record<string, string>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (!v) sp.delete(k);
      else sp.set(k, v);
    }
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div>
        <Label htmlFor="filter-status">Trạng thái</Label>
        <select
          id="filter-status"
          className="mt-1 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          value={status}
          onChange={(e) => update({ status: e.target.value })}
        >
          <option value="">Tất cả</option>
          <option value="submitted">Đã nộp</option>
          <option value="graded">Đã chấm</option>
          <option value="returned">Trả lại</option>
        </select>
      </div>
      <div>
        <Label htmlFor="filter-late">Nộp trễ</Label>
        <select
          id="filter-late"
          className="mt-1 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          value={late}
          onChange={(e) => update({ late: e.target.value })}
        >
          <option value="">Tất cả</option>
          <option value="1">Chỉ trễ</option>
          <option value="0">Đúng hạn</option>
        </select>
      </div>
      <div className="min-w-[12rem] flex-1">
        <Label htmlFor="filter-q">Tìm (tên / link)</Label>
        <input
          id="filter-q"
          className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          defaultValue={q}
          placeholder="student hoặc github.com…"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              update({ q: (e.target as HTMLInputElement).value.trim() });
            }
          }}
        />
      </div>
    </div>
  );
}
