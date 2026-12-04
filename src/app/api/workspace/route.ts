import { NextResponse } from "next/server";
import { z } from "zod";
import {
  loadFullWorkspaceDataset,
  logWorkspaceActivity,
  requireAuthenticatedContext,
} from "@/lib/server/workspace";
import { preferenceWeightsSchema } from "@/lib/validation";
import { getEnvDiagnostics } from "@/lib/supabase/config";

export async function GET() {
  const env = getEnvDiagnostics();
  if (!env.supabaseConfigured) {
    return NextResponse.json(
      {
        error: "Supabase is not configured.",
        code: "SUPABASE_NOT_CONFIGURED",
        env,
      },
      { status: 503 }
    );
  }

  const res = await loadFullWorkspaceDataset();
  if (res.error) {
    return NextResponse.json({ error: res.error.message, code: res.error.code }, { status: res.error.status });
  }

  return NextResponse.json(
    {
      ...res.dataset,
      businesses: res.businesses,
      env,
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        Vary: "Cookie",
      },
    }
  );
}

const updateWorkspaceSchema = z.object({
  full_name: z.string().trim().min(1).max(120).optional(),
  business_name: z.string().trim().min(1).max(120).optional(),
  industry: z.string().trim().max(120).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  default_weights: preferenceWeightsSchema.optional(),
});

export async function PATCH(request: Request) {
  const ctx = await requireAuthenticatedContext();
  if ("errorResponse" in ctx && ctx.errorResponse) return ctx.errorResponse;
  const { supabase, user, business } = ctx;

  try {
    const raw = await request.json();
    const parsed = updateWorkspaceSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.full_name !== undefined) {
      const { error: profErr } = await supabase
        .from("profiles")
        .update({ full_name: data.full_name })
        .eq("id", user.id);
      if (profErr) {
        return NextResponse.json({ error: profErr.message }, { status: 400 });
      }
    }

    const businessUpdates: Record<string, unknown> = {};
    if (data.business_name !== undefined) businessUpdates.name = data.business_name;
    if (data.industry !== undefined) businessUpdates.industry = data.industry;
    if (data.description !== undefined) businessUpdates.description = data.description;
    if (data.default_weights !== undefined) businessUpdates.default_weights = data.default_weights;

    if (Object.keys(businessUpdates).length > 0) {
      const { error: bizErr } = await supabase
        .from("businesses")
        .update(businessUpdates)
        .eq("id", business.id)
        .eq("owner_id", user.id);
      if (bizErr) {
        return NextResponse.json({ error: bizErr.message }, { status: 400 });
      }

      await logWorkspaceActivity(supabase, {
        businessId: business.id,
        actorId: user.id,
        actionType: "settings_updated",
        entityType: "business",
        entityId: business.id,
        summary: "Updated workspace settings and preference weights",
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request payload" },
      { status: 400 }
    );
  }
}
