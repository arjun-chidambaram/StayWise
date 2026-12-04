import { NextResponse } from "next/server";
import { customerSchema } from "@/lib/validation";
import { logWorkspaceActivity, requireAuthenticatedContext } from "@/lib/server/workspace";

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
    const parsed = customerSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("customers")
      .update(parsed.data)
      .eq("id", id)
      .eq("business_id", business.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Customer not found or unauthorized" },
        { status: 404 }
      );
    }

    await logWorkspaceActivity(supabase, {
      businessId: business.id,
      actorId: user.id,
      actionType: "customer_updated",
      entityType: "customer",
      entityId: data.id,
      summary: `Updated customer "${data.name}"`,
    });

    return NextResponse.json({ customer: data });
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
    .from("customers")
    .delete()
    .eq("id", id)
    .eq("business_id", business.id)
    .select("id, name")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Customer not found or unauthorized" },
      { status: 404 }
    );
  }

  await logWorkspaceActivity(supabase, {
    businessId: business.id,
    actorId: user.id,
    actionType: "customer_deleted",
    entityType: "customer",
    entityId: id,
    summary: `Removed customer "${data.name}"`,
  });

  return NextResponse.json({ ok: true });
}
