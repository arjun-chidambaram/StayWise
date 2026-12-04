import { NextResponse } from "next/server";
import { scenarioSchema } from "@/lib/validation";
import { logWorkspaceActivity, requireAuthenticatedContext } from "@/lib/server/workspace";
import {
  DEFAULT_PREFERENCE_WEIGHTS,
  simulateRetentionScenario,
} from "@/lib/analytics/engine";
import type { Brand, Customer } from "@/types/staywise";

export async function POST(request: Request) {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, user, business } = ctx;

  try {
    const raw = await request.json();
    const parsed = scenarioSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }

    const [{ data: brandsData }, { data: customersData }] = await Promise.all([
      supabase.from("brands").select("*").eq("business_id", business.id),
      supabase.from("customers").select("*").eq("business_id", business.id),
    ]);

    const brands = (brandsData || []) as Brand[];
    const customers = (customersData || []) as Customer[];

    if (brands.length === 0 || customers.length === 0) {
      return NextResponse.json(
        { error: "Add at least one customer and one brand before saving a scenario." },
        { status: 400 }
      );
    }

    const targetId =
      parsed.data.target_brand_id ||
      brands.find((b) => b.name === parsed.data.target_brand_name)?.id ||
      brands[0].id;

    const weights = business.default_weights || DEFAULT_PREFERENCE_WEIGHTS;
    const sim = simulateRetentionScenario(
      customers,
      brands,
      targetId,
      parsed.data.adjustments,
      weights
    );

    const isDemo = brands.some((b) => b.is_demo) || customers.some((c) => c.is_demo);

    const { data: scenario, error } = await supabase
      .from("scenarios")
      .insert({
        business_id: business.id,
        created_by: user.id,
        name: parsed.data.name,
        target_brand_id: sim.targetBrand.id,
        target_brand_name: sim.targetBrand.name,
        adjustments: parsed.data.adjustments,
        baseline_summary: sim.baselineSummary,
        proposed_summary: sim.proposedSummary,
        affected_customers: sim.affectedCustomers,
        notes: parsed.data.notes ?? null,
        is_demo: isDemo,
      })
      .select("*")
      .single();

    if (error || !scenario) {
      return NextResponse.json(
        { error: error?.message || "Failed to save scenario" },
        { status: 500 }
      );
    }

    await logWorkspaceActivity(supabase, {
      businessId: business.id,
      actorId: user.id,
      actionType: "scenario_saved",
      entityType: "scenario",
      entityId: scenario.id,
      summary: `Saved Retention Lab scenario "${scenario.name}"`,
    });

    return NextResponse.json({ scenario }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid scenario payload" },
      { status: 400 }
    );
  }
}
