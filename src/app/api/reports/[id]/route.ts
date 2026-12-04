import { NextResponse } from "next/server";
import { logWorkspaceActivity, requireAuthenticatedContext } from "@/lib/server/workspace";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, user, business } = ctx;
  const { id } = await context.params;

  const { data, error } = await supabase
    .from("reports")
    .delete()
    .eq("id", id)
    .eq("business_id", business.id)
    .select("id, title")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  await logWorkspaceActivity(supabase, {
    businessId: business.id,
    actorId: user.id,
    actionType: "report_deleted",
    entityType: "report",
    entityId: id,
    summary: `Deleted report "${data.title}"`,
  });

  return NextResponse.json({ ok: true });
}
