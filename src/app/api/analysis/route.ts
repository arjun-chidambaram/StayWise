import { NextResponse } from "next/server";
import { runAnalysisSchema } from "@/lib/validation";
import { logWorkspaceActivity, requireAuthenticatedContext } from "@/lib/server/workspace";
import {
  analyzeCustomer,
  generateDeterministicRecommendations,
} from "@/lib/analytics/engine";
import { generateAnalysisNarrative } from "@/lib/ai/gemini";
import type { Brand, Customer } from "@/types/staywise";

export const maxDuration = 30;

export async function POST(request: Request) {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, user, business } = ctx;

  try {
    const raw = await request.json();
    const parsed = runAnalysisSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }

    const { title, customerId, brandIds, weights, includeAiNarrative } = parsed.data;

    // Fetch brands owned by this workspace
    const { data: brandsData, error: brandsErr } = await supabase
      .from("brands")
      .select("*")
      .eq("business_id", business.id)
      .in("id", brandIds);

    if (brandsErr || !brandsData || brandsData.length === 0) {
      return NextResponse.json(
        { error: "No matching brands found in your workspace." },
        { status: 400 }
      );
    }

    // Fetch target customer or all workspace customers
    let custQuery = supabase.from("customers").select("*").eq("business_id", business.id);
    if (customerId) {
      custQuery = custQuery.eq("id", customerId);
    }

    const { data: customersData, error: custErr } = await custQuery;
    if (custErr || !customersData || customersData.length === 0) {
      return NextResponse.json(
        { error: "No matching customers found in your workspace. Add customers before running an analysis." },
        { status: 400 }
      );
    }

    const brands = brandsData as Brand[];
    const customers = customersData as Customer[];

    // 1. Deterministic calculations ONLY (source of truth)
    const results = customers.map((c) => analyzeCustomer(c, brands, weights));
    const overallConfidence = Math.round(
      results.reduce((sum, r) => sum + r.confidence_score, 0) / Math.max(1, results.length)
    );

    // 2. AI-generated narrative grounded in verified numbers (with deterministic fallback)
    const aiResult = await generateAnalysisNarrative({
      businessName: business.name,
      results,
      brands,
      weights,
      enableGemini: includeAiNarrative,
    });

    const resolvedTitle =
      title ||
      (customerId
        ? `Agent Simulation: ${customers[0].name}`
        : `Portfolio Analysis (${customers.length} customers)`);

    const isDemo = customers.some((c) => c.is_demo) || brands.some((b) => b.is_demo);

    const { data: analysisRow, error: analysisErr } = await supabase
      .from("analyses")
      .insert({
        business_id: business.id,
        created_by: user.id,
        title: resolvedTitle,
        customer_id: customerId || null,
        weights,
        selected_brand_ids: brands.map((b) => b.id),
        ai_status: aiResult.status,
        ai_provider: aiResult.provider,
        ai_narrative: aiResult.narrative,
        overall_confidence: overallConfidence,
        is_demo: isDemo,
      })
      .select("*")
      .single();

    if (analysisErr || !analysisRow) {
      return NextResponse.json(
        { error: analysisErr?.message || "Failed to save analysis" },
        { status: 500 }
      );
    }

    const { error: resInsertErr } = await supabase.from("analysis_results").insert(
      results.map((r) => ({
        analysis_id: analysisRow.id,
        business_id: business.id,
        customer_id: r.customer_id,
        preferred_brand_id: r.preferred_brand_id,
        best_brand_id: r.best_brand_id,
        second_brand_id: r.second_brand_id,
        preferred_brand_name: r.preferred_brand_name,
        best_brand_name: r.best_brand_name,
        second_brand_name: r.second_brand_name,
        score_difference: r.score_difference,
        switching_risk_score: r.switching_risk_score,
        risk_category: r.risk_category,
        confidence_score: r.confidence_score,
        confidence_details: r.confidence_details,
        brand_rankings: r.brand_rankings,
        risk_explanation: r.risk_explanation,
        agent_explanation: r.agent_explanation,
      }))
    );

    if (resInsertErr) {
      return NextResponse.json({ error: resInsertErr.message }, { status: 500 });
    }

    const recs = generateDeterministicRecommendations(
      business.id,
      analysisRow.id,
      customers,
      brands,
      results,
      isDemo
    );

    if (recs.length > 0) {
      const { error: recErr } = await supabase.from("recommendations").insert(recs);
      if (recErr) {
        return NextResponse.json({ error: recErr.message }, { status: 500 });
      }
    }

    await logWorkspaceActivity(supabase, {
      businessId: business.id,
      actorId: user.id,
      actionType: "analysis_completed",
      entityType: "analysis",
      entityId: analysisRow.id,
      summary: `Completed "${resolvedTitle}" (${results.length} customer${results.length > 1 ? "s" : ""})`,
    });

    return NextResponse.json(
      {
        analysis: analysisRow,
        results,
        notice: aiResult.notice || null,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run analysis" },
      { status: 400 }
    );
  }
}
