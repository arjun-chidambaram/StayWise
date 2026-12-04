import { afterEach, describe, expect, it, vi } from "vitest";
import { buildLocalDemoRecords } from "@/lib/demo-data";
import { analyzeCustomer, DEFAULT_PREFERENCE_WEIGHTS } from "@/lib/analytics/engine";

const mockCreateInteraction = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    interactions: {
      create: mockCreateInteraction,
    },
  })),
}));

import { buildDeterministicNarrative, generateAnalysisNarrative } from "./gemini";

describe("STAYWISE AI Analysis & Deterministic Fallback", () => {
  const { brands, customers } = buildLocalDemoRecords("biz-1");
  const results = customers.map((c) =>
    analyzeCustomer(c, brands, DEFAULT_PREFERENCE_WEIGHTS)
  );
  const prevKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    mockCreateInteraction.mockReset();
    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  });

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
    delete process.env.GEMINI_API_KEY;

    const out = await generateAnalysisNarrative({
      businessName: "Northstar Commerce",
      results,
      brands,
      weights: DEFAULT_PREFERENCE_WEIGHTS,
      enableGemini: true,
    });

    expect(out.status).toBe("deterministic_fallback");
    expect(out.provider).toBeNull();
    expect(out.notice).toContain("GEMINI_API_KEY is not configured");
    expect(out.narrative.executiveSummary).toContain("Northstar Commerce");
    expect(mockCreateInteraction).not.toHaveBeenCalled();
  });

  it("uses low thinking level with bounded retries and succeeds via Gemini when configured", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    mockCreateInteraction.mockResolvedValueOnce({
      output_text: JSON.stringify({
        executiveSummary: "Northstar Commerce has 15 evaluated profiles.",
        mainFindings: ["Delivery gap impacts switching risk."],
        switchingReasons: ["Slow fulfillment relative to competitors."],
        competitorAdvantages: ["Faster 2-day shipping from rivals."],
        retentionRecommendations: ["Improve delivery SLA."],
        businessImplications: "Retention improves when delivery aligns.",
        agentVisibilityNote: "Preference-weighted simulation only.",
      }),
    });

    const out = await generateAnalysisNarrative({
      businessName: "Northstar Commerce",
      results,
      brands,
      weights: DEFAULT_PREFERENCE_WEIGHTS,
      enableGemini: true,
    });

    expect(out.status).toBe("gemini");
    expect(out.provider).toBe("gemini-4-hydrogen");
    expect(mockCreateInteraction).toHaveBeenCalledTimes(1);
    const [body, options] = mockCreateInteraction.mock.calls[0];
    expect(body.model).toBe("gemini-4-hydrogen");
    expect(body.automatic_continuation).toBe(false);
    expect(body.generation_config).toEqual({
      thinking_level: "low",
      thinking_summaries: "none",
      max_output_tokens: 2048,
    });
    expect(options.retries).toEqual({ strategy: "none" });
    expect(options.timeout_ms).toBe(12000);
  });

  it("falls back from gemini-4-hydrogen to gemini-3.5-flash-lite before deterministic fallback", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    mockCreateInteraction
      .mockRejectedValueOnce(Object.assign(new Error("Request aborted"), { name: "AbortError" }))
      .mockResolvedValueOnce({
        output_text: JSON.stringify({
          executiveSummary: "Fallback Flash-Lite summary.",
          mainFindings: ["Delivery SLA affects high-risk segment."],
        }),
      });

    const out = await generateAnalysisNarrative({
      businessName: "Northstar Commerce",
      results,
      brands,
      weights: DEFAULT_PREFERENCE_WEIGHTS,
      enableGemini: true,
    });

    expect(out.status).toBe("gemini");
    expect(out.provider).toBe("gemini-3.5-flash-lite");
    expect(mockCreateInteraction).toHaveBeenCalledTimes(2);
    expect(mockCreateInteraction.mock.calls[1][0].model).toBe("gemini-3.5-flash-lite");
    expect(mockCreateInteraction.mock.calls[1][0].generation_config.thinking_level).toBe("minimal");
  });

  it("surfaces real HTTP status in deterministic fallback notice when all models fail", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    mockCreateInteraction
      .mockRejectedValueOnce(Object.assign(new Error("Resource exhausted"), { status: 429 }))
      .mockRejectedValueOnce(Object.assign(new Error("Resource exhausted"), { status: 429 }));

    const out = await generateAnalysisNarrative({
      businessName: "Northstar Commerce",
      results,
      brands,
      weights: DEFAULT_PREFERENCE_WEIGHTS,
      enableGemini: true,
    });

    expect(out.status).toBe("deterministic_fallback");
    expect(out.provider).toBeNull();
    expect(out.notice).toContain("HTTP 429: Resource exhausted");
  });
});
