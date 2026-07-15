"use client";

import { useActionState } from "react";
import {
  signInWithPassword,
  signUpWithPassword,
  type AuthFormState,
} from "@/lib/actions/auth";
import { Alert, Button, Input, Label } from "@/components/ui";

const initial: AuthFormState = {};

export function LoginForm({ next = "/dashboard" }: { next?: string }) {
  const [signInState, signInAction, signInPending] = useActionState(
    signInWithPassword,
    initial,
  );
  const [signUpState, signUpAction, signUpPending] = useActionState(
    signUpWithPassword,
    initial,
  );

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <form action={signInAction} className="space-y-3">
        <h2 className="text-lg font-semibold">Đăng nhập</h2>
        <input type="hidden" name="next" value={next} />
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <Label htmlFor="password">Mật khẩu</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        {signInState.error ? <Alert>{signInState.error}</Alert> : null}
        <Button type="submit" disabled={signInPending} className="w-full">
          {signInPending ? "Đang đăng nhập…" : "Đăng nhập"}
        </Button>
      </form>

      <form action={signUpAction} className="space-y-3">
        <h2 className="text-lg font-semibold">Đăng ký (local/dev)</h2>
        <div>
          <Label htmlFor="fullName">Họ tên</Label>
          <Input id="fullName" name="fullName" autoComplete="name" />
        </div>
        <div>
          <Label htmlFor="signup-email">Email</Label>
          <Input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </div>
        <div>
          <Label htmlFor="signup-password">Mật khẩu</Label>
          <Input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
          />
        </div>
        <div>
          <Label htmlFor="role">Vai trò</Label>
          <select
            id="role"
            name="role"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            defaultValue="student"
          >
            <option value="student">Student</option>
            <option value="teacher">Teacher</option>
          </select>
        </div>
        {signUpState.error ? <Alert>{signUpState.error}</Alert> : null}
        <Button type="submit" variant="secondary" disabled={signUpPending} className="w-full">
          {signUpPending ? "Đang tạo…" : "Tạo tài khoản"}
        </Button>
        <p className="text-xs text-zinc-500">
          Đăng ký chỉ dùng cho môi trường local. Production nên mời user qua Admin.
        </p>
      </form>
    </div>
  );
}
