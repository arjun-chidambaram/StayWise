import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DEFAULT_PREFERENCE_WEIGHTS } from "@/lib/analytics/engine";

const initWorkspaceSchema = z.object({
  full_name: z.string().trim().min(1, "Full name is required").max(120),
  business_name: z.string().trim().min(1, "Business name is required").max(120),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Unable to create Supabase server client." },
      { status: 500 }
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Verified authentication session is required before initializing workspace." },
      { status: 401 }
    );
  }

  try {
    const raw = await request.json();
    const parsed = initWorkspaceSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }

    const { full_name, business_name } = parsed.data;

    // Create or update profile only after verified session exists
    const { data: existingProfile, error: profSelectErr } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    if (profSelectErr) {
      const isMissingTable =
        profSelectErr.code === "PGRST205" ||
        profSelectErr.message.includes("schema cache");
      const isPermissionDenied = profSelectErr.code === "42501";
      return NextResponse.json(
        {
          error: isMissingTable
            ? "Database schema is not initialized yet. Run supabase/migrations/001_initial_schema.sql in your Supabase SQL Editor."
            : isPermissionDenied
              ? "Database permissions missing for authenticated users. Run supabase/migrations/003_fix_table_grants_and_rls.sql in your Supabase SQL Editor."
              : profSelectErr.message,
        },
        { status: 500 }
      );
    }

    if (!existingProfile) {
      const { error: profInsertErr } = await supabase.from("profiles").insert({
        id: user.id,
        full_name,
        email: user.email || "",
      });
      if (profInsertErr) {
        return NextResponse.json({ error: profInsertErr.message }, { status: 500 });
      }
    } else {
      const { error: profUpdateErr } = await supabase
        .from("profiles")
        .update({ full_name })
        .eq("id", user.id);
      if (profUpdateErr) {
        return NextResponse.json({ error: profUpdateErr.message }, { status: 500 });
      }
    }

    // Create workspace if not yet created by trigger, or update its initial name if created during verification
    const { data: existingBiz, error: bizSelectErr } = await supabase
      .from("businesses")
      .select("id, name")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (bizSelectErr) {
      return NextResponse.json({ error: bizSelectErr.message }, { status: 500 });
    }

    if (!existingBiz) {
      const { data: createdBiz, error: bizInsertErr } = await supabase
        .from("businesses")
        .insert({
          owner_id: user.id,
          name: business_name,
          default_weights: DEFAULT_PREFERENCE_WEIGHTS,
        })
        .select("id")
        .single();

      if (bizInsertErr || !createdBiz) {
        return NextResponse.json(
          { error: bizInsertErr?.message || "Failed to create workspace." },
          { status: 500 }
        );
      }

      await supabase.from("activity_logs").insert({
        business_id: createdBiz.id,
        actor_id: user.id,
        action_type: "workspace_initialized",
        entity_type: "business",
        entity_id: createdBiz.id,
        summary: `Initialized workspace "${business_name}"`,
      });
    } else if (existingBiz.name !== business_name) {
      await supabase
        .from("businesses")
        .update({ name: business_name })
        .eq("id", existingBiz.id)
        .eq("owner_id", user.id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
