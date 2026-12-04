-- STAYWISE Initial Database Schema & Row Level Security
-- Compatible with Supabase PostgreSQL 15+

-- Enable pgcrypto for gen_random_uuid() if not already enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- 1. Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Businesses (Workspaces)
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  industry TEXT DEFAULT 'Retail & E-Commerce',
  description TEXT,
  default_weights JSONB NOT NULL DEFAULT '{"price": 25, "delivery": 25, "availability": 20, "service": 15, "quality": 15}'::jsonb,
  demo_seeded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_businesses_owner_id ON public.businesses(owner_id);

CREATE TRIGGER set_businesses_updated_at
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Ownership helper for RLS
CREATE OR REPLACE FUNCTION public.owns_business(target_business_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id = target_business_id
      AND b.owner_id = auth.uid()
  );
$$;

-- 3. Customers
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  email TEXT,
  segment TEXT NOT NULL DEFAULT 'General',
  preferred_brand TEXT,
  purchase_frequency NUMERIC(6, 2) CHECK (purchase_frequency IS NULL OR purchase_frequency >= 0),
  average_spending NUMERIC(12, 2) CHECK (average_spending IS NULL OR average_spending >= 0),
  price_sensitivity INTEGER CHECK (price_sensitivity IS NULL OR (price_sensitivity BETWEEN 0 AND 100)),
  delivery_importance INTEGER CHECK (delivery_importance IS NULL OR (delivery_importance BETWEEN 0 AND 100)),
  availability_importance INTEGER CHECK (availability_importance IS NULL OR (availability_importance BETWEEN 0 AND 100)),
  service_importance INTEGER CHECK (service_importance IS NULL OR (service_importance BETWEEN 0 AND 100)),
  quality_importance INTEGER CHECK (quality_importance IS NULL OR (quality_importance BETWEEN 0 AND 100)),
  satisfaction_score INTEGER CHECK (satisfaction_score IS NULL OR (satisfaction_score BETWEEN 0 AND 100)),
  loyalty_indicator INTEGER CHECK (loyalty_indicator IS NULL OR (loyalty_indicator BETWEEN 0 AND 100)),
  last_purchase_date DATE,
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_customers_business_id ON public.customers(business_id);
CREATE INDEX IF NOT EXISTS idx_customers_segment ON public.customers(business_id, segment);

CREATE TRIGGER set_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Brands (Own brand & Competitors)
CREATE TABLE IF NOT EXISTS public.brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  description TEXT,
  category TEXT DEFAULT 'Direct Competitor',
  is_own_brand BOOLEAN NOT NULL DEFAULT FALSE,
  price_score INTEGER NOT NULL CHECK (price_score BETWEEN 0 AND 100),
  delivery_score INTEGER NOT NULL CHECK (delivery_score BETWEEN 0 AND 100),
  availability_score INTEGER NOT NULL CHECK (availability_score BETWEEN 0 AND 100),
  service_score INTEGER NOT NULL CHECK (service_score BETWEEN 0 AND 100),
  quality_score INTEGER NOT NULL CHECK (quality_score BETWEEN 0 AND 100),
  reputation_score INTEGER NOT NULL DEFAULT 70 CHECK (reputation_score BETWEEN 0 AND 100),
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_brands_business_id ON public.brands(business_id);

CREATE TRIGGER set_brands_updated_at
  BEFORE UPDATE ON public.brands
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Analyses
CREATE TABLE IF NOT EXISTS public.analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  weights JSONB NOT NULL,
  selected_brand_ids UUID[] NOT NULL DEFAULT '{}',
  ai_status TEXT NOT NULL DEFAULT 'deterministic_fallback' CHECK (ai_status IN ('gemini', 'deterministic_fallback')),
  ai_provider TEXT,
  ai_narrative JSONB,
  overall_confidence INTEGER CHECK (overall_confidence IS NULL OR (overall_confidence BETWEEN 0 AND 100)),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_analyses_business_id ON public.analyses(business_id, created_at DESC);

CREATE TRIGGER set_analyses_updated_at
  BEFORE UPDATE ON public.analyses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Analysis Results (per-customer trace inside an analysis run)
CREATE TABLE IF NOT EXISTS public.analysis_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id UUID NOT NULL REFERENCES public.analyses(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  preferred_brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  best_brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  second_brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  preferred_brand_name TEXT,
  best_brand_name TEXT NOT NULL,
  second_brand_name TEXT,
  score_difference NUMERIC(6, 2) NOT NULL DEFAULT 0,
  switching_risk_score INTEGER NOT NULL CHECK (switching_risk_score BETWEEN 0 AND 100),
  risk_category TEXT NOT NULL CHECK (risk_category IN ('low', 'medium', 'high')),
  confidence_score INTEGER NOT NULL CHECK (confidence_score BETWEEN 0 AND 100),
  confidence_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  brand_rankings JSONB NOT NULL,
  risk_explanation TEXT NOT NULL,
  agent_explanation TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_analysis_results_analysis_id ON public.analysis_results(analysis_id);
CREATE INDEX IF NOT EXISTS idx_analysis_results_customer_id ON public.analysis_results(customer_id);
CREATE INDEX IF NOT EXISTS idx_analysis_results_business_id ON public.analysis_results(business_id);

-- 7. Recommendations
CREATE TABLE IF NOT EXISTS public.recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  analysis_id UUID REFERENCES public.analyses(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  reason TEXT NOT NULL,
  customer_segment TEXT NOT NULL DEFAULT 'All Segments',
  impact_category TEXT NOT NULL,
  suggested_action TEXT NOT NULL,
  supporting_data TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
  source TEXT NOT NULL DEFAULT 'deterministic' CHECK (source IN ('deterministic', 'ai')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_recommendations_business_id ON public.recommendations(business_id, created_at DESC);

-- 8. Scenarios (Retention Lab What-If Simulations)
CREATE TABLE IF NOT EXISTS public.scenarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  target_brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  target_brand_name TEXT NOT NULL,
  adjustments JSONB NOT NULL,
  baseline_summary JSONB NOT NULL,
  proposed_summary JSONB NOT NULL,
  affected_customers JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_scenarios_business_id ON public.scenarios(business_id, created_at DESC);

CREATE TRIGGER set_scenarios_updated_at
  BEFORE UPDATE ON public.scenarios
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Reports
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  analysis_id UUID REFERENCES public.analyses(id) ON DELETE SET NULL,
  scenario_id UUID REFERENCES public.scenarios(id) ON DELETE SET NULL,
  report_snapshot JSONB NOT NULL,
  emailed_to TEXT,
  emailed_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_reports_business_id ON public.reports(business_id, created_at DESC);

-- 10. Activity Logs
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_business_id ON public.activity_logs(business_id, created_at DESC);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================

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

-- Profiles policies (authenticated users can read, create, and update only their own profile)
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

-- Businesses policies
CREATE POLICY "Users can view own businesses"
  ON public.businesses FOR SELECT
  USING (auth.uid() = owner_id);

CREATE POLICY "Users can create own businesses"
  ON public.businesses FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update own businesses"
  ON public.businesses FOR UPDATE
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can delete own businesses"
  ON public.businesses FOR DELETE
  USING (auth.uid() = owner_id);

-- Customers policies
CREATE POLICY "Users can view business customers"
  ON public.customers FOR SELECT
  USING (public.owns_business(business_id));

CREATE POLICY "Users can insert business customers"
  ON public.customers FOR INSERT
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can update business customers"
  ON public.customers FOR UPDATE
  USING (public.owns_business(business_id))
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can delete business customers"
  ON public.customers FOR DELETE
  USING (public.owns_business(business_id));

-- Brands policies
CREATE POLICY "Users can view business brands"
  ON public.brands FOR SELECT
  USING (public.owns_business(business_id));

CREATE POLICY "Users can insert business brands"
  ON public.brands FOR INSERT
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can update business brands"
  ON public.brands FOR UPDATE
  USING (public.owns_business(business_id))
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can delete business brands"
  ON public.brands FOR DELETE
  USING (public.owns_business(business_id));

-- Analyses policies
CREATE POLICY "Users can view business analyses"
  ON public.analyses FOR SELECT
  USING (public.owns_business(business_id));

CREATE POLICY "Users can insert business analyses"
  ON public.analyses FOR INSERT
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can update business analyses"
  ON public.analyses FOR UPDATE
  USING (public.owns_business(business_id))
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can delete business analyses"
  ON public.analyses FOR DELETE
  USING (public.owns_business(business_id));

-- Analysis results policies
CREATE POLICY "Users can view business analysis results"
  ON public.analysis_results FOR SELECT
  USING (public.owns_business(business_id));

CREATE POLICY "Users can insert business analysis results"
  ON public.analysis_results FOR INSERT
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can update business analysis results"
  ON public.analysis_results FOR UPDATE
  USING (public.owns_business(business_id))
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can delete business analysis results"
  ON public.analysis_results FOR DELETE
  USING (public.owns_business(business_id));

-- Recommendations policies
CREATE POLICY "Users can view business recommendations"
  ON public.recommendations FOR SELECT
  USING (public.owns_business(business_id));

CREATE POLICY "Users can insert business recommendations"
  ON public.recommendations FOR INSERT
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can update business recommendations"
  ON public.recommendations FOR UPDATE
  USING (public.owns_business(business_id))
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can delete business recommendations"
  ON public.recommendations FOR DELETE
  USING (public.owns_business(business_id));

-- Scenarios policies
CREATE POLICY "Users can view business scenarios"
  ON public.scenarios FOR SELECT
  USING (public.owns_business(business_id));

CREATE POLICY "Users can insert business scenarios"
  ON public.scenarios FOR INSERT
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can update business scenarios"
  ON public.scenarios FOR UPDATE
  USING (public.owns_business(business_id))
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can delete business scenarios"
  ON public.scenarios FOR DELETE
  USING (public.owns_business(business_id));

-- Reports policies
CREATE POLICY "Users can view business reports"
  ON public.reports FOR SELECT
  USING (public.owns_business(business_id));

CREATE POLICY "Users can insert business reports"
  ON public.reports FOR INSERT
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can update business reports"
  ON public.reports FOR UPDATE
  USING (public.owns_business(business_id))
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can delete business reports"
  ON public.reports FOR DELETE
  USING (public.owns_business(business_id));

-- Activity logs policies
CREATE POLICY "Users can view business activity logs"
  ON public.activity_logs FOR SELECT
  USING (public.owns_business(business_id));

CREATE POLICY "Users can insert business activity logs"
  ON public.activity_logs FOR INSERT
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can update business activity logs"
  ON public.activity_logs FOR UPDATE
  USING (public.owns_business(business_id))
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Users can delete business activity logs"
  ON public.activity_logs FOR DELETE
  USING (public.owns_business(business_id));

-- ==========================================
-- AUTH USER BOOTSTRAP TRIGGER (POST-VERIFICATION)
-- ==========================================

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
  -- Only initialize profile and workspace once email is verified (OTP confirmed)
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

-- ==========================================
-- TABLE PRIVILEGES (RLS ENFORCED)
-- ==========================================

GRANT USAGE ON SCHEMA public TO authenticated, service_role;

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

REVOKE ALL ON FUNCTION public.owns_business(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.owns_business(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
