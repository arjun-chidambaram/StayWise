-- Migration 002: Ensure profile & workspace bootstrap only triggers after OTP/email verification
-- Safe to run on top of 001_initial_schema.sql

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
  IF NEW.email_confirmed_at IS NULL THEN
    RETURN NEW;
  END IF;

  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1));
  v_business_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'business_name'), ''), v_full_name || '''s Workspace');

  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, v_full_name, NEW.email)
  ON CONFLICT (id) DO NOTHING;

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
