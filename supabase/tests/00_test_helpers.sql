-- Shared helper for SQL tests on Supabase local (auth.users FK present).
-- Source this before other suites, or it is included inline by runners.

CREATE OR REPLACE FUNCTION public.test_ensure_auth_user(
  p_id uuid,
  p_email text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'auth' AND table_name = 'users'
  ) THEN
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      is_sso_user,
      is_anonymous
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      p_id,
      'authenticated',
      'authenticated',
      p_email,
      extensions.crypt('password123', extensions.gen_salt('bf')),
      timezone('utc', now()),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', split_part(p_email, '@', 1)),
      timezone('utc', now()),
      timezone('utc', now()),
      false,
      false
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;
END;
$$;
