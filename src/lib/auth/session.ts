import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole, Profile } from "@/lib/supabase/types";

export async function getSessionProfile(): Promise<{
  userId: string;
  email: string | undefined;
  profile: Profile | null;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email,
    profile: (profile as Profile | null) ?? null,
  };
}

export async function requireSession() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  return session;
}

export async function requireRole(roles: AppRole[]) {
  const session = await requireSession();
  const role = session.profile?.role ?? "student";
  if (!roles.includes(role) && role !== "admin") {
    redirect("/dashboard");
  }
  return { ...session, role };
}
