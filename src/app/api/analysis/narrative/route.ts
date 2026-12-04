import { NextResponse } from "next/server";
import { z } from "zod";
import { generateAnalysisNarrative } from "@/lib/ai/gemini";
import { preferenceWeightsSchema } from "@/lib/validation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { requireAuthenticatedContext } from "@/lib/server/workspace";
import type { Brand, CustomerAnalysisResult } from "@/types/staywise";

export const maxDuration = 30;

const narrativeRequestSchema = z.object({
  businessName: z.string().trim().min(1),
  results: z.array(z.any()).min(1),
  brands: z.array(z.any()).min(1),
  weights: preferenceWeightsSchema,
  includeAiNarrative: z.boolean().default(true),
});

export async function POST(request: Request) {
  if (isSupabaseConfigured()) {
    const ctx = await requireAuthenticatedContext();
    if ("errorResponse" in ctx && ctx.errorResponse) {
      return ctx.errorResponse;
    }
  }

  try {
    const raw = await request.json();
    const parsed = narrativeRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }

    const aiRes = await generateAnalysisNarrative({
      businessName: parsed.data.businessName,
      results: parsed.data.results as CustomerAnalysisResult[],
      brands: parsed.data.brands as Brand[],
      weights: parsed.data.weights,
      enableGemini: parsed.data.includeAiNarrative,
    });

    return NextResponse.json(aiRes);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate narrative" },
      { status: 400 }
    );
  }
}
