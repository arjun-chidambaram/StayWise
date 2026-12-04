export type RiskCategory = "low" | "medium" | "high";

export interface PreferenceWeights {
  price: number;
  delivery: number;
  availability: number;
  service: number;
  quality: number;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  industry: string | null;
  description: string | null;
  default_weights: PreferenceWeights;
  demo_seeded: boolean;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  business_id: string;
  name: string;
  email: string | null;
  segment: string;
  preferred_brand: string | null;
  purchase_frequency: number | null;
  average_spending: number | null;
  price_sensitivity: number | null;
  delivery_importance: number | null;
  availability_importance: number | null;
  service_importance: number | null;
  quality_importance: number | null;
  satisfaction_score: number | null;
  loyalty_indicator: number | null;
  last_purchase_date: string | null;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Brand {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  category: string | null;
  is_own_brand: boolean;
  price_score: number;
  delivery_score: number;
  availability_score: number;
  service_score: number;
  quality_score: number;
  reputation_score: number;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface DimensionContribution {
  dimension: keyof PreferenceWeights;
  label: string;
  effectiveWeight: number;
  brandScore: number;
  weightedContribution: number;
}

export interface BrandRankingItem {
  rank: number;
  brandId: string;
  brandName: string;
  isOwnBrand: boolean;
  isPreferredBrand: boolean;
  globalWeightedScore: number;
  customerMatchScore: number;
  reputationScore: number;
  contributions: DimensionContribution[];
}

export interface ConfidenceDetails {
  score: number;
  availableFields: string[];
  missingFields: string[];
  influencingFactors: string[];
  limitationsNote: string;
  isDemoData: boolean;
}

export interface CustomerAnalysisResult {
  id?: string;
  analysis_id?: string;
  customer_id: string;
  customer_name: string;
  customer_segment: string;
  preferred_brand_id: string | null;
  preferred_brand_name: string | null;
  best_brand_id: string;
  best_brand_name: string;
  second_brand_id: string | null;
  second_brand_name: string | null;
  highest_alternative_name: string | null;
  score_difference: number;
  switching_risk_score: number;
  risk_category: RiskCategory;
  confidence_score: number;
  confidence_details: ConfidenceDetails;
  brand_rankings: BrandRankingItem[];
  risk_explanation: string;
  agent_explanation: string;
  risk_breakdown: {
    factor: string;
    points: number;
    maxPoints: number;
    detail: string;
  }[];
}

export interface AINarrative {
  executiveSummary: string;
  mainFindings: string[];
  switchingReasons: string[];
  competitorAdvantages: string[];
  retentionRecommendations: string[];
  businessImplications: string;
  agentVisibilityNote: string;
}

export interface Analysis {
  id: string;
  business_id: string;
  created_by: string | null;
  title: string;
  customer_id: string | null;
  weights: PreferenceWeights;
  selected_brand_ids: string[];
  ai_status: "gemini" | "deterministic_fallback";
  ai_provider: string | null;
  ai_narrative: AINarrative | null;
  overall_confidence: number | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Recommendation {
  id: string;
  business_id: string;
  analysis_id: string | null;
  customer_id: string | null;
  title: string;
  reason: string;
  customer_segment: string;
  impact_category: string;
  suggested_action: string;
  supporting_data: string;
  priority: "low" | "medium" | "high";
  source: "deterministic" | "ai";
  is_demo: boolean;
  created_at: string;
}

export interface ScenarioAdjustments {
  priceDelta: number;
  deliveryDelta: number;
  availabilityDelta: number;
  serviceDelta: number;
  qualityDelta: number;
}

export interface ScenarioSummarySnapshot {
  averageTargetBrandScore: number;
  averageSwitchingRisk: number;
  lowRiskCount: number;
  mediumRiskCount: number;
  highRiskCount: number;
  firstChoiceCount: number;
}

export interface ScenarioAffectedCustomer {
  customerId: string;
  customerName: string;
  segment: string;
  baselineRiskScore: number;
  proposedRiskScore: number;
  baselineRiskCategory: RiskCategory;
  proposedRiskCategory: RiskCategory;
  baselineBestBrand: string;
  proposedBestBrand: string;
}

export interface Scenario {
  id: string;
  business_id: string;
  created_by: string | null;
  name: string;
  target_brand_id: string | null;
  target_brand_name: string;
  adjustments: ScenarioAdjustments;
  baseline_summary: ScenarioSummarySnapshot;
  proposed_summary: ScenarioSummarySnapshot;
  affected_customers: ScenarioAffectedCustomer[];
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReportSnapshot {
  businessName: string;
  industry: string | null;
  generatedAt: string;
  isDemoIncluded: boolean;
  executiveSummary: string;
  kpis: {
    totalCustomers: number;
    atRiskCustomers: number;
    retentionRateEstimate: number;
    avgSatisfaction: number;
    competitorsTracked: number;
    analysesCompleted: number;
  };
  riskDistribution: {
    low: number;
    medium: number;
    high: number;
  };
  brandComparison: {
    name: string;
    isOwnBrand: boolean;
    weightedScore: number;
    price: number;
    delivery: number;
    availability: number;
    service: number;
    quality: number;
    reputation: number;
  }[];
  topFindings: string[];
  recommendations: {
    title: string;
    priority: string;
    segment: string;
    impactCategory: string;
    suggestedAction: string;
    supportingData: string;
  }[];
  scenarioComparison: {
    name: string;
    targetBrandName: string;
    baselineRisk: number;
    proposedRisk: number;
    baselineFirstChoice: number;
    proposedFirstChoice: number;
  } | null;
  methodologyAndLimitations: string[];
}

export interface Report {
  id: string;
  business_id: string;
  created_by: string | null;
  title: string;
  analysis_id: string | null;
  scenario_id: string | null;
  report_snapshot: ReportSnapshot;
  emailed_to: string | null;
  emailed_at: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  business_id: string;
  actor_id: string | null;
  action_type: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface WorkspaceDataset {
  business: Business;
  profile: Profile;
  customers: Customer[];
  brands: Brand[];
  analyses: Analysis[];
  analysisResults: CustomerAnalysisResult[];
  recommendations: Recommendation[];
  scenarios: Scenario[];
  reports: Report[];
  activityLogs: ActivityLog[];
  isOfflineDemoMode: boolean;
  supabaseConfigured: boolean;
}
