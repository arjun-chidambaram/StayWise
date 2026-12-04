import { NextResponse } from "next/server";
import { z } from "zod";
import {
  loadFullWorkspaceDataset,
  logWorkspaceActivity,
  requireAuthenticatedContext,
} from "@/lib/server/workspace";
import { buildReportSnapshot } from "@/lib/reports/builder";

const createReportSchema = z.object({
  title: z.string().trim().min(1).max(160),
  analysisId: z.string().uuid().nullable().optional(),
  scenarioId: z.string().uuid().nullable().optional(),
});

export async function POST(request: Request) {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, user, business } = ctx;

  try {
    const raw = await request.json();
    const parsed = createReportSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }

    const full = await loadFullWorkspaceDataset();
    if (full.error || !full.dataset) {
      return NextResponse.json(
        { error: full.error?.message || "Unable to load workspace data" },
        { status: 500 }
      );
    }

    const snapshot = buildReportSnapshot({
      business: full.dataset.business,
      customers: full.dataset.customers,
      brands: full.dataset.brands,
      analyses: full.dataset.analyses,
      analysisResults: full.dataset.analysisResults,
      recommendations: full.dataset.recommendations,
      scenarios: full.dataset.scenarios,
      selectedAnalysisId: parsed.data.analysisId,
      selectedScenarioId: parsed.data.scenarioId,
    });

    const { data: report, error } = await supabase
      .from("reports")
      .insert({
        business_id: business.id,
        created_by: user.id,
        title: parsed.data.title,
        analysis_id: parsed.data.analysisId ?? null,
        scenario_id: parsed.data.scenarioId ?? null,
        report_snapshot: snapshot,
        is_demo: snapshot.isDemoIncluded,
      })
      .select("*")
      .single();

    if (error || !report) {
      return NextResponse.json(
        { error: error?.message || "Failed to save report" },
        { status: 500 }
      );
    }

    await logWorkspaceActivity(supabase, {
      businessId: business.id,
      actorId: user.id,
      actionType: "report_saved",
      entityType: "report",
      entityId: report.id,
      summary: `Generated and saved report "${report.title}"`,
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid report request" },
      { status: 400 }
    );
  }
}
