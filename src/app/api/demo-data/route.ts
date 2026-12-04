import { NextResponse } from "next/server";
import { logWorkspaceActivity, requireAuthenticatedContext } from "@/lib/server/workspace";
import { DEMO_BRANDS, getDemoCustomers } from "@/lib/demo-data";
import {
  analyzeCustomer,
  DEFAULT_PREFERENCE_WEIGHTS,
  generateDeterministicRecommendations,
  simulateRetentionScenario,
} from "@/lib/analytics/engine";
import { buildDeterministicNarrative } from "@/lib/ai/gemini";
import type { Brand, Customer } from "@/types/staywise";

export async function POST() {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, user, business } = ctx;

  // Idempotency guard: prevent duplicate demo records
  const { count: existingDemoCount } = await supabase
    .from("customers")
    .select("*", { count: "exact", head: true })
    .eq("business_id", business.id)
    .eq("is_demo", true);

  if ((existingDemoCount || 0) > 0 || business.demo_seeded) {
    return NextResponse.json(
      {
        error: "Demonstration data is already loaded in this workspace.",
        alreadyLoaded: true,
      },
      { status: 409 }
    );
  }

  const { data: insertedBrands, error: brandErr } = await supabase
    .from("brands")
    .insert(
      DEMO_BRANDS.map((b) => ({
        ...b,
        business_id: business.id,
        is_demo: true,
      }))
    )
    .select("*");

  if (brandErr || !insertedBrands) {
    return NextResponse.json(
      { error: brandErr?.message || "Failed to insert demo brands" },
      { status: 500 }
    );
  }

  const { data: insertedCustomers, error: custErr } = await supabase
    .from("customers")
    .insert(
      getDemoCustomers().map((c) => ({
        ...c,
        business_id: business.id,
        is_demo: true,
      }))
    )
    .select("*");

  if (custErr || !insertedCustomers) {
    return NextResponse.json(
      { error: custErr?.message || "Failed to insert demo customers" },
      { status: 500 }
    );
  }

  const brands = insertedBrands as Brand[];
  const customers = insertedCustomers as Customer[];
  const weights = business.default_weights || DEFAULT_PREFERENCE_WEIGHTS;

  // Create initial baseline deterministic analysis so dashboard & insights populate immediately
  const results = customers.map((c) => analyzeCustomer(c, brands, weights));
  const narrative = buildDeterministicNarrative(business.name, results, brands, weights);
  const avgConf = Math.round(
    results.reduce((s, r) => s + r.confidence_score, 0) / Math.max(1, results.length)
  );

  const { data: analysisRow, error: analysisErr } = await supabase
    .from("analyses")
    .insert({
      business_id: business.id,
      created_by: user.id,
      title: "Demo Baseline Portfolio Analysis (Synthetic)",
      customer_id: null,
      weights,
      selected_brand_ids: brands.map((b) => b.id),
      ai_status: "deterministic_fallback",
      ai_provider: null,
      ai_narrative: narrative,
      overall_confidence: avgConf,
      is_demo: true,
    })
    .select("*")
    .single();

  if (analysisErr || !analysisRow) {
    return NextResponse.json(
      { error: analysisErr?.message || "Failed to save baseline demo analysis" },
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
    true
  );
  if (recs.length > 0) {
    const { error: recsErr } = await supabase.from("recommendations").insert(recs);
    if (recsErr) {
      return NextResponse.json({ error: recsErr.message }, { status: 500 });
    }
  }

  // Create one sample Retention Lab scenario
  const ownBrand = brands.find((b) => b.is_own_brand) || brands[0];
  if (ownBrand) {
    const adjustments = {
      priceDelta: 0,
      deliveryDelta: 15,
      availabilityDelta: 10,
      serviceDelta: 0,
      qualityDelta: 0,
    };
    const sim = simulateRetentionScenario(customers, brands, ownBrand.id, adjustments, weights);
    const { error: scErr } = await supabase.from("scenarios").insert({
      business_id: business.id,
      created_by: user.id,
      name: "Demo: +15 Delivery & +10 Availability SLA",
      target_brand_id: ownBrand.id,
      target_brand_name: ownBrand.name,
      adjustments,
      baseline_summary: sim.baselineSummary,
      proposed_summary: sim.proposedSummary,
      affected_customers: sim.affectedCustomers,
      notes: "Synthetic demonstration scenario illustrating logistics recovery.",
      is_demo: true,
    });
    if (scErr) {
      return NextResponse.json({ error: scErr.message }, { status: 500 });
    }
  }

  const { error: bizUpdateErr } = await supabase
    .from("businesses")
    .update({ demo_seeded: true })
    .eq("id", business.id)
    .eq("owner_id", user.id);

  if (bizUpdateErr) {
    return NextResponse.json({ error: bizUpdateErr.message }, { status: 500 });
  }

  await logWorkspaceActivity(supabase, {
    businessId: business.id,
    actorId: user.id,
    actionType: "demo_data_loaded",
    entityType: "business",
    entityId: business.id,
    summary: `Loaded ${customers.length} synthetic demo customers and ${brands.length} brands`,
  });

  return NextResponse.json({
    ok: true,
    customersAdded: customers.length,
    brandsAdded: brands.length,
  });
}

export async function DELETE() {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, user, business } = ctx;

  await Promise.all([
    supabase.from("recommendations").delete().eq("business_id", business.id).eq("is_demo", true),
    supabase.from("scenarios").delete().eq("business_id", business.id).eq("is_demo", true),
    supabase.from("reports").delete().eq("business_id", business.id).eq("is_demo", true),
    supabase.from("analyses").delete().eq("business_id", business.id).eq("is_demo", true),
    supabase.from("customers").delete().eq("business_id", business.id).eq("is_demo", true),
    supabase.from("brands").delete().eq("business_id", business.id).eq("is_demo", true),
  ]);

  await supabase
    .from("businesses")
    .update({ demo_seeded: false })
    .eq("id", business.id)
    .eq("owner_id", user.id);

  await logWorkspaceActivity(supabase, {
    businessId: business.id,
    actorId: user.id,
    actionType: "demo_data_removed",
    entityType: "business",
    entityId: business.id,
    summary: "Removed synthetic demonstration data from workspace",
  });

  return NextResponse.json({ ok: true });
}
