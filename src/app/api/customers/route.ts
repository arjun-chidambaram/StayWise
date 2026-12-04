import { NextResponse } from "next/server";
import { z } from "zod";
import { customerSchema } from "@/lib/validation";
import { logWorkspaceActivity, requireAuthenticatedContext } from "@/lib/server/workspace";

export async function GET() {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, business } = ctx;

  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ customers: data });
}

const bulkCustomersSchema = z.object({
  customers: z.array(customerSchema).min(1).max(500),
});

export async function POST(request: Request) {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, user, business } = ctx;

  try {
    const raw = await request.json();

    // Support both single customer object and bulk { customers: [...] } import
    if (Array.isArray(raw?.customers)) {
      const parsedBulk = bulkCustomersSchema.safeParse(raw);
      if (!parsedBulk.success) {
        return NextResponse.json(
          { error: parsedBulk.error.issues.map((i) => i.message).join("; ") },
          { status: 400 }
        );
      }

      const rows = parsedBulk.data.customers.map((c) => ({
        ...c,
        business_id: business.id,
        is_demo: false,
      }));

      const { data, error } = await supabase.from("customers").insert(rows).select("*");
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      await logWorkspaceActivity(supabase, {
        businessId: business.id,
        actorId: user.id,
        actionType: "customers_imported",
        entityType: "customer",
        summary: `Imported ${rows.length} customer records via CSV`,
      });

      return NextResponse.json({ customers: data }, { status: 201 });
    }

    const parsed = customerSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("customers")
      .insert({
        ...parsed.data,
        business_id: business.id,
        is_demo: false,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logWorkspaceActivity(supabase, {
      businessId: business.id,
      actorId: user.id,
      actionType: "customer_created",
      entityType: "customer",
      entityId: data.id,
      summary: `Added customer "${data.name}"`,
    });

    return NextResponse.json({ customer: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
