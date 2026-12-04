import { describe, expect, it } from "vitest";
import { buildDeterministicNarrative, generateAnalysisNarrative } from "./gemini";
import { buildLocalDemoRecords } from "@/lib/demo-data";
import { analyzeCustomer, DEFAULT_PREFERENCE_WEIGHTS } from "@/lib/analytics/engine";

describe("STAYWISE AI Analysis & Deterministic Fallback", () => {
  const { brands, customers } = buildLocalDemoRecords("biz-1");
  const results = customers.map((c) =>
    analyzeCustomer(c, brands, DEFAULT_PREFERENCE_WEIGHTS)
  );

  it("generates deterministic narrative grounded in actual analysis results", () => {
    const narrative = buildDeterministicNarrative(
      "Northstar Commerce",
      results,
      brands,
      DEFAULT_PREFERENCE_WEIGHTS
    );
    expect(narrative.executiveSummary).toContain("Northstar Commerce");
    expect(narrative.executiveSummary).toContain("15 evaluated customer profiles");
    expect(narrative.agentVisibilityNote).toContain("Simulation notice");
    expect(narrative.mainFindings.length).toBeGreaterThan(0);
    expect(narrative.retentionRecommendations.length).toBeGreaterThan(0);
  });

  it("falls back deterministically without throwing when GEMINI_API_KEY is missing", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const out = await generateAnalysisNarrative({
      businessName: "Northstar Commerce",
      results,
      brands,
      weights: DEFAULT_PREFERENCE_WEIGHTS,
      enableGemini: true,
    });

    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    }

    expect(out.status).toBe("deterministic_fallback");
    expect(out.provider).toBeNull();
    expect(out.notice).toContain("GEMINI_API_KEY is not configured");
    expect(out.narrative.executiveSummary).toContain("Northstar Commerce");
  });
});
