function required(name: string, value: string | undefined): string {
  if (!value || value.trim().length === 0) {
    // Allow production build without secrets; runtime routes still fail clearly.
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE === "phase-production-build") {
      return `missing-${name}`;
    }
    throw new Error(
      `Missing environment variable ${name}. Copy .env.example to .env.local and fill Supabase keys.`,
    );
  }
  return value.trim();
}

export function getPublicSupabaseEnv() {
  return {
    url: required(
      "NEXT_PUBLIC_SUPABASE_URL",
      process.env.NEXT_PUBLIC_SUPABASE_URL,
    ),
    anonKey: required(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ),
  };
}

export function getSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000"
  );
}

/** Server-only. Never import this module from client components. */
export function getServiceRoleKey(): string {
  return required(
    "SUPABASE_SERVICE_ROLE_KEY",
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}
