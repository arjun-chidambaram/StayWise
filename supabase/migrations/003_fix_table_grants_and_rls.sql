-- Migration 003: Grant authenticated table privileges while keeping strict RLS enabled
-- Fixes PostgreSQL 42501 ("permission denied for table profiles") for verified users

-- 1. Schema usage for authenticated & service_role
GRANT USAGE ON SCHEMA public TO authenticated, service_role;

-- 2. Ensure anon and public roles cannot bypass RLS or write to user tables
REVOKE ALL ON TABLE public.profiles FROM anon, public;
REVOKE ALL ON TABLE public.businesses FROM anon, public;
REVOKE ALL ON TABLE public.customers FROM anon, public;
REVOKE ALL ON TABLE public.brands FROM anon, public;
REVOKE ALL ON TABLE public.analyses FROM anon, public;
REVOKE ALL ON TABLE public.analysis_results FROM anon, public;
REVOKE ALL ON TABLE public.recommendations FROM anon, public;
REVOKE ALL ON TABLE public.scenarios FROM anon, public;
REVOKE ALL ON TABLE public.reports FROM anon, public;
REVOKE ALL ON TABLE public.activity_logs FROM anon, public;

-- 3. Grant required table privileges to authenticated role (enforced by RLS policies)
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.businesses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.brands TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.analyses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.analysis_results TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recommendations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.scenarios TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.reports TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.activity_logs TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- 4. Ensure RLS remains enabled on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- 5. Lock down and scope profiles RLS policies strictly to authenticated owner
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can delete own profile" ON public.profiles;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 6. Scope owns_business() helper execution and harden handle_new_user() SECURITY DEFINER trigger
REVOKE ALL ON FUNCTION public.owns_business(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.owns_business(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_business_name TEXT;
  v_business_id UUID;
  v_existing_biz UUID;
BEGIN
  -- Create profile and workspace only after email/OTP verification
  IF NEW.email_confirmed_at IS NULL THEN
    RETURN NEW;
  END IF;

  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1));
  v_business_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'business_name'), ''), v_full_name || '''s Workspace');

  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, v_full_name, COALESCE(NEW.email, ''))
  ON CONFLICT (id) DO UPDATE
    SET full_name = COALESCE(NULLIF(trim(EXCLUDED.full_name), ''), public.profiles.full_name),
        email = COALESCE(NULLIF(trim(EXCLUDED.email), ''), public.profiles.email);

  SELECT id INTO v_existing_biz
  FROM public.businesses
  WHERE owner_id = NEW.id
  LIMIT 1;

  IF v_existing_biz IS NULL THEN
    INSERT INTO public.businesses (owner_id, name)
    VALUES (NEW.id, v_business_name)
    RETURNING id INTO v_business_id;

    INSERT INTO public.activity_logs (business_id, actor_id, action_type, entity_type, entity_id, summary)
    VALUES (
      v_business_id,
      NEW.id,
      'workspace_initialized',
      'business',
      v_business_id,
      'Initialized workspace "' || v_business_name || '"'
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS on_auth_user_verified ON auth.users;
CREATE TRIGGER on_auth_user_verified
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.handle_new_user();
