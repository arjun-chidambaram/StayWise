import type {
  Brand,
  BrandRankingItem,
  ConfidenceDetails,
  Customer,
  CustomerAnalysisResult,
  DimensionContribution,
  PreferenceWeights,
  Recommendation,
  RiskCategory,
  ScenarioAdjustments,
  ScenarioAffectedCustomer,
  ScenarioSummarySnapshot,
} from "@/types/staywise";
import { clamp, roundTo } from "@/lib/utils";

export const DEFAULT_PREFERENCE_WEIGHTS: PreferenceWeights = {
  price: 25,
  delivery: 25,
  availability: 20,
  service: 15,
  quality: 15,
};

export const SWITCHING_RISK_THRESHOLDS = {
  lowMax: 34,
  mediumMax: 64,
} as const;

export const SWITCHING_RISK_FORMULA_DOC = [
  {
    factor: "Competitive Preference Gap",
    maxPoints: 35,
    description:
      "Measures how strongly the highest-ranked competitor outperforms the customer's currently preferred brand (or business baseline) on weighted preferences.",
  },
  {
    factor: "Satisfaction Deficit",
    maxPoints: 25,
    description:
      "Evaluates dissatisfaction from reported customer satisfaction score (0–100). Omitted from denominator if unrecorded.",
  },
  {
    factor: "Loyalty Deficit",
    maxPoints: 18,
    description:
      "Reflects lower stated brand loyalty or repeat commitment (0–100). Omitted from denominator if unrecorded.",
  },
  {
    factor: "Recency & Purchase Cadence",
    maxPoints: 12,
    description:
      "Combines days since last purchase and annual purchase frequency without double-counting satisfaction.",
  },
  {
    factor: "Price Sensitivity Exposure",
    maxPoints: 10,
    description:
      "Captures vulnerability when price-sensitive customers face a competitor with a strictly higher price competitiveness score.",
  },
] as const;

const DIMENSION_LABELS: Record<keyof PreferenceWeights, string> = {
  price: "Price Competitiveness",
  delivery: "Delivery Performance",
  availability: "Product Availability",
  service: "Customer Service",
  quality: "Product Quality",
};

/**
 * Normalizes a PreferenceWeights object so all dimensions are non-negative and sum to 1.0.
 */
export function normalizeWeights(weights: PreferenceWeights): PreferenceWeights {
  const sanitized = {
    price: Math.max(0, Number(weights.price) || 0),
    delivery: Math.max(0, Number(weights.delivery) || 0),
    availability: Math.max(0, Number(weights.availability) || 0),
    service: Math.max(0, Number(weights.service) || 0),
    quality: Math.max(0, Number(weights.quality) || 0),
  };
  const total =
    sanitized.price +
    sanitized.delivery +
    sanitized.availability +
    sanitized.service +
    sanitized.quality;

  if (total <= 0) {
    return { price: 0.25, delivery: 0.25, availability: 0.2, service: 0.15, quality: 0.15 };
  }

  return {
    price: sanitized.price / total,
    delivery: sanitized.delivery / total,
    availability: sanitized.availability / total,
    service: sanitized.service / total,
    quality: sanitized.quality / total,
  };
}

/**
 * Computes the global weighted brand score on a 0–100 scale.
 * Formula: sum(BrandDimensionScore * NormalizedWeight)
 */
export function calculateGlobalBrandScore(
  brand: Pick<
    Brand,
    "price_score" | "delivery_score" | "availability_score" | "service_score" | "quality_score"
  >,
  weights: PreferenceWeights
): number {
  const w = normalizeWeights(weights);
  const score =
    brand.price_score * w.price +
    brand.delivery_score * w.delivery +
    brand.availability_score * w.availability +
    brand.service_score * w.service +
    brand.quality_score * w.quality;
  return roundTo(clamp(score, 0, 100), 2);
}

/**
 * Computes effective customer-specific weights by blending baseline analysis weights
 * with the customer's stated preference profile. Missing dimensions use neutral 50
 * so missing data is never silently treated as zero or negative importance.
 */
export function computeCustomerEffectiveWeights(
  customer: Customer,
  baseWeights: PreferenceWeights
): PreferenceWeights {
  const w = normalizeWeights(baseWeights);
  const raw = {
    price: w.price * (0.5 + (customer.price_sensitivity ?? 50) / 100),
    delivery: w.delivery * (0.5 + (customer.delivery_importance ?? 50) / 100),
    availability: w.availability * (0.5 + (customer.availability_importance ?? 50) / 100),
    service: w.service * (0.5 + (customer.service_importance ?? 50) / 100),
    quality: w.quality * (0.5 + (customer.quality_importance ?? 50) / 100),
  };
  return normalizeWeights(raw);
}

export function classifyRisk(score: number): RiskCategory {
  if (score <= SWITCHING_RISK_THRESHOLDS.lowMax) return "low";
  if (score <= SWITCHING_RISK_THRESHOLDS.mediumMax) return "medium";
  return "high";
}

function getBrandDimensionScore(brand: Brand, dim: keyof PreferenceWeights): number {
  switch (dim) {
    case "price":
      return brand.price_score;
    case "delivery":
      return brand.delivery_score;
    case "availability":
      return brand.availability_score;
    case "service":
      return brand.service_score;
    case "quality":
      return brand.quality_score;
  }
}

function computeDaysSinceDate(dateStr: string | null, referenceDate = new Date()): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const diffDays = (referenceDate.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
  return Math.max(0, Math.round(diffDays));
}

/**
 * Evaluates a single customer against all selected brands using deterministic formulas.
 */
export function analyzeCustomer(
  customer: Customer,
  brands: Brand[],
  weights: PreferenceWeights,
  referenceDate = new Date()
): CustomerAnalysisResult {
  if (brands.length === 0) {
    throw new Error("At least one brand is required to run an analysis.");
  }

  const effectiveWeights = computeCustomerEffectiveWeights(customer, weights);
  const preferredNameLower = customer.preferred_brand?.trim().toLowerCase() || null;

  const rankings: BrandRankingItem[] = brands
    .map((brand) => {
      const globalWeightedScore = calculateGlobalBrandScore(brand, weights);
      const dimensions: (keyof PreferenceWeights)[] = [
        "price",
        "delivery",
        "availability",
        "service",
        "quality",
      ];

      const contributions: DimensionContribution[] = dimensions.map((dim) => {
        const brandScore = getBrandDimensionScore(brand, dim);
        const effW = effectiveWeights[dim];
        return {
          dimension: dim,
          label: DIMENSION_LABELS[dim],
          effectiveWeight: roundTo(effW * 100, 1),
          brandScore,
          weightedContribution: roundTo(effW * brandScore, 2),
        };
      });

      const customerMatchScore = roundTo(
        clamp(
          contributions.reduce((sum, item) => sum + item.weightedContribution, 0),
          0,
          100
        ),
        2
      );

      const isPreferredBrand = Boolean(
        preferredNameLower && brand.name.trim().toLowerCase() === preferredNameLower
      );

      return {
        rank: 0,
        brandId: brand.id,
        brandName: brand.name,
        isOwnBrand: brand.is_own_brand,
        isPreferredBrand,
        globalWeightedScore,
        customerMatchScore,
        reputationScore: brand.reputation_score,
        contributions,
      };
    })
    .sort((a, b) => {
      if (b.customerMatchScore !== a.customerMatchScore) {
        return b.customerMatchScore - a.customerMatchScore;
      }
      return b.reputationScore - a.reputationScore;
    })
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  const bestBrand = rankings[0];
  const secondBrand = rankings.length > 1 ? rankings[1] : null;

  // Locate customer's preferred brand or fall back to business own brand for baseline comparison
  const preferredRanking =
    rankings.find((r) => r.isPreferredBrand) ||
    rankings.find((r) => r.isOwnBrand) ||
    null;

  const preferredBrandObj = preferredRanking
    ? brands.find((b) => b.id === preferredRanking.brandId) || null
    : null;

  const highestAlternative =
    rankings.find((r) => !preferredRanking || r.brandId !== preferredRanking.brandId) || null;
  const highestAlternativeObj = highestAlternative
    ? brands.find((b) => b.id === highestAlternative.brandId) || null
    : null;

  const scoreDifference =
    preferredRanking && highestAlternative
      ? roundTo(highestAlternative.customerMatchScore - preferredRanking.customerMatchScore, 2)
      : secondBrand
        ? roundTo(bestBrand.customerMatchScore - secondBrand.customerMatchScore, 2)
        : 0;

  // --- Switching Risk Heuristic (0-100) ---
  // Uses active denominator scaling so missing inputs NEVER penalize or artificially improve risk.
  const riskBreakdown: CustomerAnalysisResult["risk_breakdown"] = [];
  let activePoints = 0;
  let activeMaxPoints = 0;
  const availableFields: string[] = [];
  const missingFields: string[] = [];

  // Track customer preference field availability
  const fieldChecks: [string, unknown][] = [
    ["Preferred Brand", customer.preferred_brand],
    ["Satisfaction Score", customer.satisfaction_score],
    ["Loyalty Indicator", customer.loyalty_indicator],
    ["Purchase Frequency", customer.purchase_frequency],
    ["Last Purchase Date", customer.last_purchase_date],
    ["Price Sensitivity", customer.price_sensitivity],
    ["Delivery Importance", customer.delivery_importance],
    ["Availability Importance", customer.availability_importance],
    ["Service Importance", customer.service_importance],
    ["Quality Importance", customer.quality_importance],
  ];
  for (const [label, val] of fieldChecks) {
    if (val !== null && val !== undefined && val !== "") {
      availableFields.push(label);
    } else {
      missingFields.push(label);
    }
  }

  // Factor 1: Competitive Preference Gap (max 35)
  if (preferredRanking && highestAlternative) {
    const gap = Math.max(0, highestAlternative.customerMatchScore - preferredRanking.customerMatchScore);
    const pts = roundTo(clamp(gap * 2.5, 0, 35), 1);
    activePoints += pts;
    activeMaxPoints += 35;
    riskBreakdown.push({
      factor: "Competitive Preference Gap",
      points: pts,
      maxPoints: 35,
      detail:
        gap > 0
          ? `${highestAlternative.brandName} leads ${preferredRanking.brandName} by ${gap.toFixed(1)} weighted pts.`
          : `${preferredRanking.brandName} currently leads all tracked alternatives.`,
    });
  } else if (secondBrand) {
    // No preferred brand specified: evaluate competitiveness tightness only with reduced weight
    const margin = Math.max(0, bestBrand.customerMatchScore - secondBrand.customerMatchScore);
    const pts = roundTo(clamp(17.5 - margin * 0.5, 4, 22), 1);
    activePoints += pts;
    activeMaxPoints += 35;
    riskBreakdown.push({
      factor: "Competitive Preference Gap",
      points: pts,
      maxPoints: 35,
      detail: `Preferred brand unspecified; top two brands differ by ${margin.toFixed(1)} pts.`,
    });
  }

  // Factor 2: Satisfaction Deficit (max 25)
  if (customer.satisfaction_score !== null && customer.satisfaction_score !== undefined) {
    const pts = roundTo(((100 - clamp(customer.satisfaction_score, 0, 100)) / 100) * 25, 1);
    activePoints += pts;
    activeMaxPoints += 25;
    riskBreakdown.push({
      factor: "Satisfaction Deficit",
      points: pts,
      maxPoints: 25,
      detail: `Reported satisfaction is ${customer.satisfaction_score}/100.`,
    });
  }

  // Factor 3: Loyalty Deficit (max 18)
  if (customer.loyalty_indicator !== null && customer.loyalty_indicator !== undefined) {
    const pts = roundTo(((100 - clamp(customer.loyalty_indicator, 0, 100)) / 100) * 18, 1);
    activePoints += pts;
    activeMaxPoints += 18;
    riskBreakdown.push({
      factor: "Loyalty Deficit",
      points: pts,
      maxPoints: 18,
      detail: `Loyalty indicator is ${customer.loyalty_indicator}/100.`,
    });
  }

  // Factor 4: Recency & Purchase Cadence (max 12, split 6 + 6 if available)
  const daysSince = computeDaysSinceDate(customer.last_purchase_date, referenceDate);
  if (daysSince !== null) {
    const recencyRatio = clamp((daysSince - 21) / 150, 0, 1);
    const pts = roundTo(recencyRatio * 6, 1);
    activePoints += pts;
    activeMaxPoints += 6;
    riskBreakdown.push({
      factor: "Purchase Recency",
      points: pts,
      maxPoints: 6,
      detail: `Last purchase was ${daysSince} days ago.`,
    });
  }

  if (customer.purchase_frequency !== null && customer.purchase_frequency !== undefined) {
    // 12+ purchases/year -> minimal cadence risk; <= 1/year -> higher cadence risk
    const cadenceRatio = clamp(1 - customer.purchase_frequency / 12, 0, 1);
    const pts = roundTo(cadenceRatio * 6, 1);
    activePoints += pts;
    activeMaxPoints += 6;
    riskBreakdown.push({
      factor: "Purchase Frequency",
      points: pts,
      maxPoints: 6,
      detail: `${customer.purchase_frequency} orders/year recorded.`,
    });
  }

  // Factor 5: Price Sensitivity Exposure (max 10)
  if (
    customer.price_sensitivity !== null &&
    customer.price_sensitivity !== undefined &&
    preferredBrandObj &&
    highestAlternativeObj
  ) {
    const priceAdvantage = Math.max(
      0,
      highestAlternativeObj.price_score - preferredBrandObj.price_score
    );
    const pts = roundTo(
      (clamp(customer.price_sensitivity, 0, 100) / 100) * clamp(priceAdvantage / 25, 0, 1) * 10,
      1
    );
    activePoints += pts;
    activeMaxPoints += 10;
    riskBreakdown.push({
      factor: "Price Sensitivity Exposure",
      points: pts,
      maxPoints: 10,
      detail:
        priceAdvantage > 0
          ? `Price sensitivity ${customer.price_sensitivity}/100 with ${priceAdvantage}-pt competitor price edge.`
          : `Preferred brand matches or beats alternative on price competitiveness.`,
    });
  }

  const switchingRiskScore =
    activeMaxPoints > 0
      ? Math.round(clamp((activePoints / activeMaxPoints) * 100, 0, 100))
      : 50;

  const riskCategory = classifyRisk(switchingRiskScore);

  // --- Confidence Score (based on data completeness, NOT statistical probability) ---
  const completenessRatio = availableFields.length / fieldChecks.length;
  const brandCoverageBonus = brands.length >= 3 ? 15 : brands.length === 2 ? 10 : 0;
  const confidenceScore = Math.round(clamp(completenessRatio * 85 + brandCoverageBonus, 15, 100));

  // Identify top influencing dimensions for explanations
  const sortedDims = (
    ["price", "delivery", "availability", "service", "quality"] as (keyof PreferenceWeights)[]
  ).sort((a, b) => effectiveWeights[b] - effectiveWeights[a]);

  const topDim = sortedDims[0];
  const secondDim = sortedDims[1];

  // Build explainable AI-agent ranking narrative (deterministic)
  let agentExplanation = "";
  if (preferredRanking && highestAlternative && scoreDifference > 0) {
    const altObj = brands.find((b) => b.id === highestAlternative.brandId)!;
    const prefObj = brands.find((b) => b.id === preferredRanking.brandId)!;
    const winningDims = sortedDims
      .filter((d) => getBrandDimensionScore(altObj, d) > getBrandDimensionScore(prefObj, d))
      .slice(0, 2)
      .map((d) => DIMENSION_LABELS[d].toLowerCase());

    agentExplanation = `${highestAlternative.brandName} ranks #1 (${highestAlternative.customerMatchScore.toFixed(1)}/100) ahead of ${preferredRanking.brandName} (${preferredRanking.customerMatchScore.toFixed(1)}/100) because it performs stronger on ${
      winningDims.length > 0 ? winningDims.join(" and ") : DIMENSION_LABELS[topDim].toLowerCase()
    }, which carry high priority in ${customer.name}'s preference profile.`;
  } else if (preferredRanking && secondBrand) {
    agentExplanation = `${bestBrand.brandName} ranks #1 (${bestBrand.customerMatchScore.toFixed(1)}/100), leading ${secondBrand.brandName} (${secondBrand.customerMatchScore.toFixed(1)}/100) by ${Math.abs(scoreDifference).toFixed(1)} points, driven primarily by ${DIMENSION_LABELS[topDim].toLowerCase()} and ${DIMENSION_LABELS[secondDim].toLowerCase()}.`;
  } else {
    agentExplanation = `${bestBrand.brandName} achieves the highest preference match (${bestBrand.customerMatchScore.toFixed(1)}/100) based on weighted ${DIMENSION_LABELS[topDim].toLowerCase()} and ${DIMENSION_LABELS[secondDim].toLowerCase()}.`;
  }

  // Build plain-language risk explanation
  const riskLabel =
    riskCategory === "low" ? "Low" : riskCategory === "medium" ? "Medium" : "High";
  const satNote =
    customer.satisfaction_score === null
      ? "Satisfaction score is not recorded."
      : customer.satisfaction_score >= 75
        ? `Customer satisfaction remains relatively strong (${customer.satisfaction_score}/100).`
        : customer.satisfaction_score >= 50
          ? `Customer satisfaction is moderate (${customer.satisfaction_score}/100).`
          : `Low satisfaction (${customer.satisfaction_score}/100) elevates retention urgency.`;

  const gapNote =
    preferredRanking && highestAlternative && scoreDifference > 0
      ? `${highestAlternative.brandName} outperforms ${preferredRanking.brandName} by ${scoreDifference.toFixed(1)} weighted points.`
      : `${preferredRanking?.brandName || bestBrand.brandName} currently holds the strongest preference match.`;

  const riskExplanation = `${riskLabel} switching risk (${switchingRiskScore}/100): ${gapNote} ${satNote}`;

  const confidenceDetails: ConfidenceDetails = {
    score: confidenceScore,
    availableFields,
    missingFields,
    influencingFactors: [
      `${DIMENSION_LABELS[topDim]} (${roundTo(effectiveWeights[topDim] * 100, 1)}% effective weight)`,
      `${DIMENSION_LABELS[secondDim]} (${roundTo(effectiveWeights[secondDim] * 100, 1)}% effective weight)`,
      ...riskBreakdown.slice(0, 2).map((r) => `${r.factor}: ${r.points}/${r.maxPoints} pts`),
    ],
    limitationsNote:
      missingFields.length > 0
        ? `Missing ${missingFields.join(", ")}. Missing inputs were excluded from the risk denominator rather than treated negatively, reducing data completeness confidence.`
        : "All customer preference and behavioral fields are populated. Scores represent heuristic decision-support indicators rather than statistical churn probabilities.",
    isDemoData: customer.is_demo,
  };

  return {
    customer_id: customer.id,
    customer_name: customer.name,
    customer_segment: customer.segment,
    preferred_brand_id: preferredRanking?.brandId || null,
    preferred_brand_name: preferredRanking?.brandName || customer.preferred_brand || null,
    best_brand_id: bestBrand.brandId,
    best_brand_name: bestBrand.brandName,
    second_brand_id: secondBrand?.brandId || null,
    second_brand_name: secondBrand?.brandName || null,
    highest_alternative_name: highestAlternative?.brandName || null,
    score_difference: scoreDifference,
    switching_risk_score: switchingRiskScore,
    risk_category: riskCategory,
    confidence_score: confidenceScore,
    confidence_details: confidenceDetails,
    brand_rankings: rankings,
    risk_explanation: riskExplanation,
    agent_explanation: agentExplanation,
    risk_breakdown: riskBreakdown,
  };
}

/**
 * Generates deterministic, traceable retention recommendations from analysis results.
 */
export function generateDeterministicRecommendations(
  businessId: string,
  analysisId: string | null,
  customers: Customer[],
  brands: Brand[],
  results: CustomerAnalysisResult[],
  isDemo: boolean
): Omit<Recommendation, "id" | "created_at">[] {
  if (results.length === 0 || brands.length === 0) return [];

  const recs: Omit<Recommendation, "id" | "created_at">[] = [];
  const ownBrand = brands.find((b) => b.is_own_brand) || brands[0];
  const competitors = brands.filter((b) => b.id !== ownBrand.id);

  // Dimension gap check against best competitor
  if (competitors.length > 0) {
    const dimChecks: {
      dim: keyof PreferenceWeights;
      title: string;
      impact: string;
      action: string;
      prefField: keyof Customer;
    }[] = [
      {
        dim: "delivery",
        title: "Close delivery reliability gap for delivery-sensitive accounts",
        impact: "Delivery Experience",
        action:
          "Audit fulfillment SLAs, offer guaranteed 2-day shipping tiers for medium/high-risk segments, and surface delivery ETAs clearly to AI shopping agents.",
        prefField: "delivery_importance",
      },
      {
        dim: "price",
        title: "Introduce targeted loyalty pricing for price-sensitive segments",
        impact: "Pricing & Incentives",
        action:
          "Test bundle discounts, loyalty-tier rebates, or free-shipping thresholds specifically for customers with price sensitivity >= 65 instead of broad margin-eroding markdowns.",
        prefField: "price_sensitivity",
      },
      {
        dim: "availability",
        title: "Prioritize inventory buffers on high-demand SKUs",
        impact: "Inventory & Availability",
        action:
          "Improve real-time stock feeds and safety-stock allocation for repeat segments where out-of-stock events trigger AI agent substitution.",
        prefField: "availability_importance",
      },
      {
        dim: "service",
        title: "Upgrade proactive support for at-risk accounts",
        impact: "Customer Service",
        action:
          "Establish proactive post-purchase check-ins and streamlined return/resolution SLAs for customers showing moderate-to-high switching risk.",
        prefField: "service_importance",
      },
      {
        dim: "quality",
        title: "Reinforce product quality proof and guarantees",
        impact: "Product Quality",
        action:
          "Publish verified quality benchmarks, warranty clarity, and structured product specifications so AI shopping agents rank your offering higher on durability.",
        prefField: "quality_importance",
      },
    ];

    for (const check of dimChecks) {
      const ownVal = getBrandDimensionScore(ownBrand, check.dim);
      const topComp = [...competitors].sort(
        (a, b) => getBrandDimensionScore(b, check.dim) - getBrandDimensionScore(a, check.dim)
      )[0];
      const topCompVal = getBrandDimensionScore(topComp, check.dim);
      const gap = topCompVal - ownVal;

      const sensitiveAtRisk = results.filter((r) => {
        const cust = customers.find((c) => c.id === r.customer_id);
        const prefVal = cust ? (cust[check.prefField] as number | null) : null;
        return r.risk_category !== "low" && (prefVal ?? 50) >= 60;
      });

      if (gap >= 5 || sensitiveAtRisk.length >= 2) {
        const affectedSegments = Array.from(
          new Set(sensitiveAtRisk.map((r) => r.customer_segment))
        );
        recs.push({
          business_id: businessId,
          analysis_id: analysisId,
          customer_id: null,
          title: check.title,
          reason:
            gap >= 5
              ? `${topComp.name} leads ${ownBrand.name} by ${gap} points on ${DIMENSION_LABELS[check.dim].toLowerCase()} (${topCompVal} vs ${ownVal}).`
              : `${sensitiveAtRisk.length} medium/high-risk customers assign high importance to ${DIMENSION_LABELS[check.dim].toLowerCase()}.`,
          customer_segment:
            affectedSegments.length > 0 ? affectedSegments.slice(0, 2).join(", ") : "All Segments",
          impact_category: check.impact,
          suggested_action: check.action,
          supporting_data: `${sensitiveAtRisk.length} elevated-risk customers prioritize this dimension; ${ownBrand.name} scores ${ownVal}/100 vs ${topComp.name} ${topCompVal}/100.`,
          priority: gap >= 12 || sensitiveAtRisk.length >= 4 ? "high" : "medium",
          source: "deterministic",
          is_demo: isDemo,
        });
      }
    }
  }

  // High-risk customer outreach recommendation
  const highRisk = results.filter((r) => r.risk_category === "high");
  if (highRisk.length > 0) {
    const topHigh = [...highRisk].sort((a, b) => b.switching_risk_score - a.switching_risk_score);
    recs.push({
      business_id: businessId,
      analysis_id: analysisId,
      customer_id: topHigh[0].customer_id,
      title: `Immediate retention outreach for ${highRisk.length} high-risk customer${highRisk.length > 1 ? "s" : ""}`,
      reason: `High switching-risk indicators (>= 65/100) detected, led by ${topHigh[0].customer_name} (${topHigh[0].switching_risk_score}/100).`,
      customer_segment: Array.from(new Set(highRisk.map((r) => r.customer_segment))).join(", "),
      impact_category: "Account Retention",
      suggested_action:
        "Conduct targeted satisfaction recovery and review individual preference gaps before the next renewal or purchase cycle.",
      supporting_data: `${highRisk.length} of ${results.length} analyzed customers fall in the High Risk tier (65–100).`,
      priority: "high",
      source: "deterministic",
      is_demo: isDemo,
    });
  }

  if (recs.length === 0) {
    recs.push({
      business_id: businessId,
      analysis_id: analysisId,
      customer_id: null,
      title: "Maintain competitive moat and monitor agent preference shifts",
      reason: `${ownBrand.name} performs competitively across current customer preference profiles.`,
      customer_segment: "All Segments",
      impact_category: "Proactive Retention",
      suggested_action:
        "Continue tracking competitor delivery and pricing updates quarterly and run Retention Lab stress tests before seasonal campaigns.",
      supporting_data: `Average switching risk across ${results.length} customers is ${Math.round(
        results.reduce((s, r) => s + r.switching_risk_score, 0) / results.length
      )}/100.`,
      priority: "low",
      source: "deterministic",
      is_demo: isDemo,
    });
  }

  return recs.slice(0, 6);
}

/**
 * Simulates a Retention Lab what-if scenario WITHOUT mutating baseline brand records.
 */
export function simulateRetentionScenario(
  customers: Customer[],
  brands: Brand[],
  targetBrandId: string,
  adjustments: ScenarioAdjustments,
  weights: PreferenceWeights
): {
  targetBrand: Brand;
  simulatedBrands: Brand[];
  baselineResults: CustomerAnalysisResult[];
  proposedResults: CustomerAnalysisResult[];
  baselineSummary: ScenarioSummarySnapshot;
  proposedSummary: ScenarioSummarySnapshot;
  affectedCustomers: ScenarioAffectedCustomer[];
} {
  const targetBrand = brands.find((b) => b.id === targetBrandId) || brands[0];
  if (!targetBrand) {
    throw new Error("Target brand not found for simulation.");
  }

  const simulatedBrands = brands.map((b) => {
    if (b.id !== targetBrand.id) return b;
    return {
      ...b,
      price_score: Math.round(clamp(b.price_score + adjustments.priceDelta, 0, 100)),
      delivery_score: Math.round(clamp(b.delivery_score + adjustments.deliveryDelta, 0, 100)),
      availability_score: Math.round(
        clamp(b.availability_score + adjustments.availabilityDelta, 0, 100)
      ),
      service_score: Math.round(clamp(b.service_score + adjustments.serviceDelta, 0, 100)),
      quality_score: Math.round(clamp(b.quality_score + adjustments.qualityDelta, 0, 100)),
    };
  });

  const baselineResults = customers.map((c) => analyzeCustomer(c, brands, weights));
  const proposedResults = customers.map((c) => analyzeCustomer(c, simulatedBrands, weights));

  const summarize = (
    resList: CustomerAnalysisResult[],
    brandSet: Brand[]
  ): ScenarioSummarySnapshot => {
    const simTarget = brandSet.find((b) => b.id === targetBrand.id)!;
    const avgRisk =
      resList.length > 0
        ? roundTo(
            resList.reduce((s, r) => s + r.switching_risk_score, 0) / resList.length,
            1
          )
        : 0;
    return {
      averageTargetBrandScore: calculateGlobalBrandScore(simTarget, weights),
      averageSwitchingRisk: avgRisk,
      lowRiskCount: resList.filter((r) => r.risk_category === "low").length,
      mediumRiskCount: resList.filter((r) => r.risk_category === "medium").length,
      highRiskCount: resList.filter((r) => r.risk_category === "high").length,
      firstChoiceCount: resList.filter((r) => r.best_brand_id === targetBrand.id).length,
    };
  };

  const affectedCustomers: ScenarioAffectedCustomer[] = baselineResults.map((base, idx) => {
    const prop = proposedResults[idx];
    return {
      customerId: base.customer_id,
      customerName: base.customer_name,
      segment: base.customer_segment,
      baselineRiskScore: base.switching_risk_score,
      proposedRiskScore: prop.switching_risk_score,
      baselineRiskCategory: base.risk_category,
      proposedRiskCategory: prop.risk_category,
      baselineBestBrand: base.best_brand_name,
      proposedBestBrand: prop.best_brand_name,
    };
  });

  return {
    targetBrand,
    simulatedBrands,
    baselineResults,
    proposedResults,
    baselineSummary: summarize(baselineResults, brands),
    proposedSummary: summarize(proposedResults, simulatedBrands),
    affectedCustomers,
  };
}
