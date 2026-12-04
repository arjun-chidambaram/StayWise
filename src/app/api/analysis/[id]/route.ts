import { NextResponse } from "next/server";
import { logWorkspaceActivity, requireAuthenticatedContext } from "@/lib/server/workspace";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, business } = ctx;
  const { id } = await context.params;

  const { data: analysis, error } = await supabase
    .from("analyses")
    .select("*")
    .eq("id", id)
    .eq("business_id", business.id)
    .single();

  if (error || !analysis) {
    return NextResponse.json({ error: "Analysis not found" }, { status: 404 });
  }

  const { data: results } = await supabase
    .from("analysis_results")
    .select("*, customers(name, segment)")
    .eq("analysis_id", id)
    .eq("business_id", business.id);

  const { data: recommendations } = await supabase
    .from("recommendations")
    .select("*")
    .eq("analysis_id", id)
    .eq("business_id", business.id);

  return NextResponse.json({ analysis, results: results || [], recommendations: recommendations || [] });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, user, business } = ctx;
  const { id } = await context.params;

  const { data, error } = await supabase
    .from("analyses")
    .delete()
    .eq("id", id)
    .eq("business_id", business.id)
    .select("id, title")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Analysis not found" }, { status: 404 });
  }

  await logWorkspaceActivity(supabase, {
    businessId: business.id,
    actorId: user.id,
    actionType: "analysis_deleted",
    entityType: "analysis",
    entityId: id,
    summary: `Deleted analysis "${data.title}"`,
  });

  return NextResponse.json({ ok: true });
}
