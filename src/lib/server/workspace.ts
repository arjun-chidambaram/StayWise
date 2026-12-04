import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getEnvDiagnostics, isSupabaseConfigured } from "@/lib/supabase/config";
import type {
  ActivityLog,
  Analysis,
  Brand,
  Business,
  Customer,
  CustomerAnalysisResult,
  Profile,
  Recommendation,
  Report,
  Scenario,
  WorkspaceDataset,
} from "@/types/staywise";
import { DEFAULT_PREFERENCE_WEIGHTS } from "@/lib/analytics/engine";

export async function requireAuthenticatedContext() {
  if (!isSupabaseConfigured()) {
    return {
      errorResponse: NextResponse.json(
        {
          error:
            "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
          code: "SUPABASE_NOT_CONFIGURED",
        },
        { status: 503 }
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      errorResponse: NextResponse.json(
        { error: "Unable to initialize Supabase server client." },
        { status: 500 }
      ),
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
    };
  }

  // Ensure profile exists
  const { data: initialProfile, error: profileQueryErr } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  let profile = initialProfile;

  if (profileQueryErr) {
    const isMissingTable =
      profileQueryErr.code === "PGRST205" ||
      profileQueryErr.message.includes("schema cache");
    const isPermissionDenied = profileQueryErr.code === "42501";
    return {
      errorResponse: NextResponse.json(
        {
          error: isMissingTable
            ? "Database schema is not initialized yet. Run supabase/migrations/001_initial_schema.sql in your Supabase SQL Editor."
            : isPermissionDenied
              ? "Database permissions missing for authenticated users. Run supabase/migrations/003_fix_table_grants_and_rls.sql in your Supabase SQL Editor."
              : `Failed to query profile: ${profileQueryErr.message}`,
          code: isMissingTable
            ? "SCHEMA_NOT_INITIALIZED"
            : isPermissionDenied
              ? "PERMISSION_DENIED"
              : profileQueryErr.code,
        },
        { status: 500 }
      ),
    };
  }

  if (!profile) {
    const fullName =
      (user.user_metadata?.full_name as string | undefined)?.trim() ||
      user.email?.split("@")[0] ||
      "Executive User";
    const { data: insertedProfile, error: profErr } = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        full_name: fullName,
        email: user.email || "",
      })
      .select("*")
      .single<Profile>();

    if (profErr) {
      return {
        errorResponse: NextResponse.json(
          { error: `Failed to initialize profile: ${profErr.message}` },
          { status: 500 }
        ),
      };
    }
    profile = insertedProfile;
  }

  // Ensure business workspace exists (also supports multi-workspace selection via query/header if desired)
  const { data: businesses, error: bizErr } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: true });

  if (bizErr) {
    return {
      errorResponse: NextResponse.json(
        { error: `Database query failed: ${bizErr.message}` },
        { status: 500 }
      ),
    };
  }

  let business: Business | undefined = businesses?.[0] as Business | undefined;

  if (!business) {
    const bizName =
      (user.user_metadata?.business_name as string | undefined)?.trim() ||
      `${profile.full_name || "My"}'s Workspace`;
    const { data: createdBiz, error: createBizErr } = await supabase
      .from("businesses")
      .insert({
        owner_id: user.id,
        name: bizName,
        default_weights: DEFAULT_PREFERENCE_WEIGHTS,
      })
      .select("*")
      .single<Business>();

    if (createBizErr) {
      return {
        errorResponse: NextResponse.json(
          { error: `Failed to initialize workspace: ${createBizErr.message}` },
          { status: 500 }
        ),
      };
    }
    business = createdBiz;
  }

  return { supabase, user, profile, business, businesses: (businesses || [business]) as Business[] };
}

export async function logWorkspaceActivity(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  params: {
    businessId: string;
    actorId: string;
    actionType: string;
    entityType: string;
    entityId?: string | null;
    summary: string;
    metadata?: Record<string, unknown>;
  }
) {
  await supabase.from("activity_logs").insert({
    business_id: params.businessId,
    actor_id: params.actorId,
    action_type: params.actionType,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    summary: params.summary,
    metadata: params.metadata ?? {},
  });
}

export async function loadFullWorkspaceDataset(): Promise<
  | { dataset: WorkspaceDataset; businesses: Business[]; error?: never }
  | { dataset?: never; businesses?: never; error: { status: number; message: string; code?: string } }
> {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) {
    const body = (await ctx.errorResponse.json()) as { error: string; code?: string };
    return {
      error: {
        status: ctx.errorResponse.status,
        message: body.error,
        code: body.code,
      },
    };
  }

  const { supabase, profile, business, businesses } = ctx;

  const [
    customersRes,
    brandsRes,
    analysesRes,
    resultsRes,
    recsRes,
    scenariosRes,
    reportsRes,
    logsRes,
  ] = await Promise.all([
    supabase
      .from("customers")
      .select("*")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("brands")
      .select("*")
      .eq("business_id", business.id)
      .order("is_own_brand", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("analyses")
      .select("*")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(25),
    supabase
      .from("analysis_results")
      .select("*, customers(name, segment)")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(250),
    supabase
      .from("recommendations")
      .select("*")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("scenarios")
      .select("*")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("reports")
      .select("*")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("activity_logs")
      .select("*")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  const queryError =
    customersRes.error ||
    brandsRes.error ||
    analysesRes.error ||
    resultsRes.error ||
    recsRes.error ||
    scenariosRes.error ||
    reportsRes.error ||
    logsRes.error;

  if (queryError) {
    const isMissingTable =
      queryError.code === "PGRST205" || queryError.message.includes("schema cache");
    return {
      error: {
        status: 500,
        message: isMissingTable
          ? "Database tables are missing. Run supabase/migrations/001_initial_schema.sql in your Supabase SQL Editor."
          : `Database query error: ${queryError.message}`,
        code: isMissingTable ? "SCHEMA_NOT_INITIALIZED" : queryError.code,
      },
    };
  }

  const mappedResults: CustomerAnalysisResult[] = (resultsRes.data || []).map((row) => {
    const customerRel = row.customers as { name?: string; segment?: string } | null;
    return {
      id: row.id,
      analysis_id: row.analysis_id,
      customer_id: row.customer_id,
      customer_name: customerRel?.name || "Customer",
      customer_segment: customerRel?.segment || "General",
      preferred_brand_id: row.preferred_brand_id,
      preferred_brand_name: row.preferred_brand_name,
      best_brand_id: row.best_brand_id,
      best_brand_name: row.best_brand_name,
      second_brand_id: row.second_brand_id,
      second_brand_name: row.second_brand_name,
      highest_alternative_name: row.brand_rankings?.[0]?.brandName || row.best_brand_name,
      score_difference: Number(row.score_difference || 0),
      switching_risk_score: Number(row.switching_risk_score || 0),
      risk_category: row.risk_category,
      confidence_score: Number(row.confidence_score || 0),
      confidence_details: row.confidence_details,
      brand_rankings: row.brand_rankings,
      risk_explanation: row.risk_explanation,
      agent_explanation: row.agent_explanation,
      risk_breakdown: [],
    };
  });

  const env = getEnvDiagnostics();

  return {
    businesses,
    dataset: {
      business,
      profile,
      customers: (customersRes.data || []) as Customer[],
      brands: (brandsRes.data || []) as Brand[],
      analyses: (analysesRes.data || []) as Analysis[],
      analysisResults: mappedResults,
      recommendations: (recsRes.data || []) as Recommendation[],
      scenarios: (scenariosRes.data || []) as Scenario[],
      reports: (reportsRes.data || []) as Report[],
      activityLogs: (logsRes.data || []) as ActivityLog[],
      isOfflineDemoMode: false,
      supabaseConfigured: env.supabaseConfigured,
    },
  };
}
