-- Auto-create public.profiles when a new auth.users row is created.
-- Safe when auth schema is present (Supabase); no-op friendly outside.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.app_role;
  v_name text;
BEGIN
  v_name := COALESCE(
    NEW.raw_user_meta_data ->> 'full_name',
    split_part(COALESCE(NEW.email, 'user'), '@', 1)
  );

  BEGIN
    v_role := COALESCE(
      (NEW.raw_user_meta_data ->> 'role')::public.app_role,
      'student'::public.app_role
    );
  EXCEPTION
    WHEN others THEN
      v_role := 'student'::public.app_role;
  END;

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (NEW.id, NEW.email, v_name, v_role)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name);

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'auth' AND table_name = 'users'
  ) THEN
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_new_user();
  ELSE
    RAISE NOTICE 'auth.users not found; profile trigger skipped';
  END IF;
END $$;
