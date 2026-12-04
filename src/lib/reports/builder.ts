import {
  analyzeCustomer,
  calculateGlobalBrandScore,
  DEFAULT_PREFERENCE_WEIGHTS,
  generateDeterministicRecommendations,
} from "@/lib/analytics/engine";
import { roundTo } from "@/lib/utils";
import type {
  Analysis,
  Brand,
  Business,
  Customer,
  CustomerAnalysisResult,
  PreferenceWeights,
  Recommendation,
  ReportSnapshot,
  Scenario,
} from "@/types/staywise";

export function buildReportSnapshot(params: {
  business: Business;
  customers: Customer[];
  brands: Brand[];
  analyses: Analysis[];
  analysisResults: CustomerAnalysisResult[];
  recommendations: Recommendation[];
  scenarios: Scenario[];
  selectedAnalysisId?: string | null;
  selectedScenarioId?: string | null;
  generatedAt?: string;
}): ReportSnapshot {
  const {
    business,
    customers,
    brands,
    analyses,
    analysisResults,
    recommendations,
    scenarios,
    selectedAnalysisId,
    selectedScenarioId,
    generatedAt,
  } = params;

  const resolvedGeneratedAt = generatedAt || new Date().toISOString();
  const refDate = new Date(resolvedGeneratedAt);

  const weights: PreferenceWeights = business.default_weights || DEFAULT_PREFERENCE_WEIGHTS;

  // Use stored results for the selected analysis if available; otherwise evaluate current customers & brands deterministically
  const latestAnalysis = selectedAnalysisId
    ? analyses.find((a) => a.id === selectedAnalysisId) || analyses[0]
    : analyses[0];

  const storedForSelected =
    analysisResults.length > 0 && latestAnalysis
      ? analysisResults.filter((r) => r.analysis_id === latestAnalysis.id)
      : [];

  // Ensure portfolio-level KPIs and risk distribution stay aligned with all workspace customers
  const effectiveResults: CustomerAnalysisResult[] =
    customers.length > 0 && brands.length > 0
      ? customers.map((c) => {
          const matched = storedForSelected.find((r) => r.customer_id === c.id);
          return matched || analyzeCustomer(c, brands, weights, refDate);
        })
      : storedForSelected;

  const low = effectiveResults.filter((r) => r.risk_category === "low").length;
  const medium = effectiveResults.filter((r) => r.risk_category === "medium").length;
  const high = effectiveResults.filter((r) => r.risk_category === "high").length;

  const totalCustomers = customers.length;
  const atRiskCustomers = medium + high;
  const retentionRateEstimate =
    effectiveResults.length > 0
      ? roundTo(((effectiveResults.length - high) / effectiveResults.length) * 100, 1)
      : 0;

  const satScores = customers
    .map((c) => c.satisfaction_score)
    .filter((v): v is number => v !== null && v !== undefined);
  const avgSatisfaction =
    satScores.length > 0
      ? roundTo(satScores.reduce((a, b) => a + b, 0) / satScores.length, 1)
      : 0;

  const competitorsTracked = brands.filter((b) => !b.is_own_brand).length;

  const brandComparison = brands
    .map((b) => ({
      name: b.name,
      isOwnBrand: b.is_own_brand,
      weightedScore: calculateGlobalBrandScore(b, weights),
      price: b.price_score,
      delivery: b.delivery_score,
      availability: b.availability_score,
      service: b.service_score,
      quality: b.quality_score,
      reputation: b.reputation_score,
    }))
    .sort((a, b) => b.weightedScore - a.weightedScore);

  const activeScenario = selectedScenarioId
    ? scenarios.find((s) => s.id === selectedScenarioId) || scenarios[0]
    : scenarios[0];

  const derivedRecs =
    recommendations.length > 0
      ? recommendations
      : generateDeterministicRecommendations(
          business.id,
          latestAnalysis?.id || null,
          customers,
          brands,
          effectiveResults,
          customers.some((c) => c.is_demo)
        );

  const isDemoIncluded =
    customers.some((c) => c.is_demo) || brands.some((b) => b.is_demo);

  const executiveSummary =
    latestAnalysis?.ai_narrative?.executiveSummary ||
    `Retention intelligence overview for ${business.name}: ${totalCustomers} customers evaluated across ${brands.length} tracked brands (${competitorsTracked} competitors). ${high} customers fall in the High switching-risk tier (65–100) and ${medium} in Medium risk (35–64), yielding an estimated baseline retention posture of ${retentionRateEstimate}%.`;

  const topFindings =
    latestAnalysis?.ai_narrative?.mainFindings && latestAnalysis.ai_narrative.mainFindings.length > 0
      ? latestAnalysis.ai_narrative.mainFindings
      : [
          `${atRiskCustomers} of ${totalCustomers} customers carry medium or high heuristic switching-risk indicators.`,
          brandComparison[0]
            ? `Highest overall weighted brand score: ${brandComparison[0].name} (${brandComparison[0].weightedScore}/100).`
            : "Add brands to benchmark weighted performance.",
          `Average recorded customer satisfaction across profiled accounts is ${avgSatisfaction}/100.`,
        ];

  return {
    businessName: business.name,
    industry: business.industry,
    generatedAt: resolvedGeneratedAt,
    isDemoIncluded,
    executiveSummary,
    kpis: {
      totalCustomers,
      atRiskCustomers,
      retentionRateEstimate,
      avgSatisfaction,
      competitorsTracked,
      analysesCompleted: analyses.length,
    },
    riskDistribution: { low, medium, high },
    brandComparison,
    topFindings,
    recommendations: derivedRecs.slice(0, 6).map((r) => ({
      title: r.title,
      priority: r.priority,
      segment: r.customer_segment,
      impactCategory: r.impact_category,
      suggestedAction: r.suggested_action,
      supportingData: r.supporting_data,
    })),
    scenarioComparison: activeScenario
      ? {
          name: activeScenario.name,
          targetBrandName: activeScenario.target_brand_name,
          baselineRisk: activeScenario.baseline_summary.averageSwitchingRisk,
          proposedRisk: activeScenario.proposed_summary.averageSwitchingRisk,
          baselineFirstChoice: activeScenario.baseline_summary.firstChoiceCount,
          proposedFirstChoice: activeScenario.proposed_summary.firstChoiceCount,
        }
      : null,
    methodologyAndLimitations: [
      "Weighted Brand Scores combine Price, Delivery, Availability, Customer Service, and Quality (0–100 scale) normalized to sum to 100%.",
      "Customer Preference Matching blends workspace weights with each customer's stated dimension priorities. Missing individual dimensions use neutral midpoint weighting and lower the completeness confidence indicator.",
      "Switching-Risk Indicators (0–34 Low, 35–64 Medium, 65–100 High) are transparent heuristic decision-support scores rather than statistical churn probabilities or trained ML predictions.",
      "AI Shopping-Agent rankings simulate preference-driven brand evaluation and do not access proprietary external marketplace ranking algorithms.",
      ...(isDemoIncluded
        ? [
            "Notice: This dataset includes synthetic demonstration records clearly flagged for evaluation purposes.",
          ]
        : []),
    ],
  };
}
