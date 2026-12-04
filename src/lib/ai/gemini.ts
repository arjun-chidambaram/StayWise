import { GoogleGenAI } from "@google/genai";
import type {
  AINarrative,
  Brand,
  CustomerAnalysisResult,
  PreferenceWeights,
} from "@/types/staywise";
import { roundTo } from "@/lib/utils";

const GEMINI_TIMEOUT_MS = 18000;

const NARRATIVE_JSON_SCHEMA = {
  type: "object",
  properties: {
    executiveSummary: { type: "string" },
    mainFindings: { type: "array", items: { type: "string" } },
    switchingReasons: { type: "array", items: { type: "string" } },
    competitorAdvantages: { type: "array", items: { type: "string" } },
    retentionRecommendations: { type: "array", items: { type: "string" } },
    businessImplications: { type: "string" },
    agentVisibilityNote: { type: "string" },
  },
  required: [
    "executiveSummary",
    "mainFindings",
    "switchingReasons",
    "competitorAdvantages",
    "retentionRecommendations",
    "businessImplications",
    "agentVisibilityNote",
  ],
};

export function buildDeterministicNarrative(
  businessName: string,
  results: CustomerAnalysisResult[],
  brands: Brand[],
  weights: PreferenceWeights
): AINarrative {
  const total = results.length;
  const highCount = results.filter((r) => r.risk_category === "high").length;
  const medCount = results.filter((r) => r.risk_category === "medium").length;
  const lowCount = results.filter((r) => r.risk_category === "low").length;
  const avgRisk =
    total > 0
      ? roundTo(results.reduce((s, r) => s + r.switching_risk_score, 0) / total, 1)
      : 0;

  const ownBrand = brands.find((b) => b.is_own_brand) || brands[0];
  const competitors = brands.filter((b) => b.id !== ownBrand?.id);

  // Determine strongest competitor dimension gaps
  const compEdges: string[] = [];
  if (ownBrand && competitors.length > 0) {
    const dims: { key: keyof Brand; label: string }[] = [
      { key: "delivery_score", label: "delivery performance" },
      { key: "price_score", label: "price competitiveness" },
      { key: "availability_score", label: "product availability" },
      { key: "service_score", label: "customer service" },
      { key: "quality_score", label: "product quality" },
    ];
    for (const d of dims) {
      const topComp = [...competitors].sort(
        (a, b) => Number(b[d.key]) - Number(a[d.key])
      )[0];
      const gap = Number(topComp[d.key]) - Number(ownBrand[d.key]);
      if (gap > 0) {
        compEdges.push(
          `${topComp.name} leads ${ownBrand.name} by ${gap} pts on ${d.label} (${topComp[d.key]} vs ${ownBrand[d.key]}).`
        );
      }
    }
  }

  const topAtRisk = [...results]
    .sort((a, b) => b.switching_risk_score - a.switching_risk_score)
    .slice(0, 3);

  const brandWinCounts = new Map<string, number>();
  for (const r of results) {
    brandWinCounts.set(r.best_brand_name, (brandWinCounts.get(r.best_brand_name) || 0) + 1);
  }
  const topRecommendedBrand =
    Array.from(brandWinCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ||
    ownBrand?.name ||
    "leading competitor";

  return {
    executiveSummary: `Across ${total} evaluated customer profile${total === 1 ? "" : "s"} for ${businessName}, the deterministic switching-risk average is ${avgRisk}/100 (${highCount} high risk, ${medCount} medium risk, ${lowCount} low risk). Simulated AI shopping-agent evaluation ranks ${topRecommendedBrand} #1 most frequently under the configured weights (Price ${weights.price}%, Delivery ${weights.delivery}%, Availability ${weights.availability}%, Service ${weights.service}%, Quality ${weights.quality}%).`,
    mainFindings: [
      `${highCount + medCount} of ${total} evaluated customers show elevated switching risk (>= 35/100), warranting targeted retention interventions.`,
      topAtRisk[0]
        ? `Highest switching-risk indicator: ${topAtRisk[0].customer_name} (${topAtRisk[0].switching_risk_score}/100, ${topAtRisk[0].risk_category.toUpperCase()}) where ${topAtRisk[0].best_brand_name} ranks #1.`
        : "No elevated customer switching risks detected in the current selection.",
      `Average data completeness confidence across this run is ${roundTo(
        results.reduce((s, r) => s + r.confidence_score, 0) / Math.max(1, total),
        0
      )}%.`,
    ],
    switchingReasons: topAtRisk.map((r) => r.risk_explanation),
    competitorAdvantages:
      compEdges.length > 0
        ? compEdges.slice(0, 4)
        : [
            "No competitor holds a material dimension lead over the baseline brand in the evaluated dimensions.",
          ],
    retentionRecommendations: [
      "Prioritize operational improvements on the largest competitor gaps (delivery speed and stock availability) before applying broad price discounts.",
      "Use the Retention Lab simulator to quantify how a +10 to +15 point improvement in delivery or availability shifts first-choice agent rankings.",
      "Trigger proactive outreach for high-risk accounts with declining satisfaction or extended purchase recency.",
    ],
    businessImplications:
      "In agentic commerce workflows, automated shopping assistants rank offers deterministically against explicit buyer criteria such as delivery speed, stock certainty, and total cost. Closing targeted operational gaps protects repeat demand without eroding margin across loyal segments.",
    agentVisibilityNote:
      "Simulation notice: Rankings reflect a deterministic model of how an AI shopping agent weighs the stated attributes in STAYWISE. This does not query proprietary third-party marketplace ranking algorithms.",
  };
}

export async function generateAnalysisNarrative(params: {
  businessName: string;
  results: CustomerAnalysisResult[];
  brands: Brand[];
  weights: PreferenceWeights;
  enableGemini?: boolean;
}): Promise<{
  status: "gemini" | "deterministic_fallback";
  provider: string | null;
  narrative: AINarrative;
  notice?: string;
}> {
  const { businessName, results, brands, weights, enableGemini = true } = params;
  const fallback = buildDeterministicNarrative(businessName, results, brands, weights);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!enableGemini || !apiKey) {
    return {
      status: "deterministic_fallback",
      provider: null,
      narrative: fallback,
      notice: !enableGemini
        ? "Deterministic narrative generated (Gemini AI narrative disabled for this run)."
        : "GEMINI_API_KEY is not configured. Showing deterministic narrative grounded in calculated scores.",
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const groundedContext = {
      businessName,
      weights,
      brands: brands.map((b) => ({
        name: b.name,
        isOwnBrand: b.is_own_brand,
        price: b.price_score,
        delivery: b.delivery_score,
        availability: b.availability_score,
        service: b.service_score,
        quality: b.quality_score,
        reputation: b.reputation_score,
      })),
      summaryStats: {
        evaluatedCustomers: results.length,
        highRisk: results.filter((r) => r.risk_category === "high").length,
        mediumRisk: results.filter((r) => r.risk_category === "medium").length,
        lowRisk: results.filter((r) => r.risk_category === "low").length,
        avgSwitchingRisk: roundTo(
          results.reduce((s, r) => s + r.switching_risk_score, 0) / Math.max(1, results.length),
          1
        ),
      },
      customerSamples: results.slice(0, 10).map((r) => ({
        name: r.customer_name,
        segment: r.customer_segment,
        preferredBrand: r.preferred_brand_name,
        bestMatchBrand: r.best_brand_name,
        scoreDifference: r.score_difference,
        switchingRiskScore: r.switching_risk_score,
        riskCategory: r.risk_category,
        confidenceScore: r.confidence_score,
        topRankings: r.brand_rankings.slice(0, 3).map((br) => ({
          rank: br.rank,
          brand: br.brandName,
          matchScore: br.customerMatchScore,
        })),
      })),
    };

    const prompt = [
      "You are an executive customer-retention and agentic-commerce analyst for STAYWISE.",
      "Analyze the following VERIFIED deterministic calculations.",
      "STRICT RULES:",
      "1. Never invent, recalculate, or alter any numerical score, percentage, or ranking. Only cite numbers present in the JSON below.",
      "2. Clearly frame shopping-agent results as a transparent preference simulation, never claiming access to private marketplace ranking algorithms.",
      "3. Never guarantee retention outcomes; frame recommendations as strategic options.",
      "4. Keep language concise, executive, and actionable.",
      "",
      `GROUNDED DATA:\n${JSON.stringify(groundedContext, null, 2)}`,
    ].join("\n");

    const interactionPromise = ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: prompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: NARRATIVE_JSON_SCHEMA,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Gemini request timed out")), GEMINI_TIMEOUT_MS)
    );

    const interaction = await Promise.race([interactionPromise, timeoutPromise]);
    const rawText = interaction.output_text;

    if (!rawText) {
      throw new Error("Empty response from Gemini Interactions API");
    }

    const parsed = JSON.parse(rawText) as Partial<AINarrative>;
    if (!parsed.executiveSummary || !Array.isArray(parsed.mainFindings)) {
      throw new Error("Malformed structured JSON from Gemini");
    }

    return {
      status: "gemini",
      provider: "gemini-4-hydrogen",
      narrative: {
        executiveSummary: parsed.executiveSummary,
        mainFindings: parsed.mainFindings,
        switchingReasons: parsed.switchingReasons || fallback.switchingReasons,
        competitorAdvantages: parsed.competitorAdvantages || fallback.competitorAdvantages,
        retentionRecommendations:
          parsed.retentionRecommendations || fallback.retentionRecommendations,
        businessImplications: parsed.businessImplications || fallback.businessImplications,
        agentVisibilityNote: parsed.agentVisibilityNote || fallback.agentVisibilityNote,
      },
    };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : "Unknown Gemini error";
    return {
      status: "deterministic_fallback",
      provider: null,
      narrative: fallback,
      notice: `Gemini AI narrative unavailable (${errMsg}). Displaying deterministic narrative grounded in calculated scores.`,
    };
  }
}
