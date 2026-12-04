import { NextResponse } from "next/server";
import { z } from "zod";
import { logWorkspaceActivity, requireAuthenticatedContext } from "@/lib/server/workspace";

const renameSchema = z.object({
  name: z.string().trim().min(1, "Scenario name cannot be empty").max(120),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, user, business } = ctx;
  const { id } = await context.params;

  try {
    const raw = await request.json();
    const parsed = renameSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("scenarios")
      .update({ name: parsed.data.name })
      .eq("id", id)
      .eq("business_id", business.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
    }

    await logWorkspaceActivity(supabase, {
      businessId: business.id,
      actorId: user.id,
      actionType: "scenario_renamed",
      entityType: "scenario",
      entityId: id,
      summary: `Renamed scenario to "${data.name}"`,
    });

    return NextResponse.json({ scenario: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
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
    .from("scenarios")
    .delete()
    .eq("id", id)
    .eq("business_id", business.id)
    .select("id, name")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }

  await logWorkspaceActivity(supabase, {
    businessId: business.id,
    actorId: user.id,
    actionType: "scenario_deleted",
    entityType: "scenario",
    entityId: id,
    summary: `Deleted scenario "${data.name}"`,
  });

  return NextResponse.json({ ok: true });
}
