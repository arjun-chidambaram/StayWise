"use client";

import * as React from "react";
import type {
  Analysis,
  Brand,
  Customer,
  CustomerAnalysisResult,
  PreferenceWeights,
  Recommendation,
  Report,
  Scenario,
  ScenarioAdjustments,
  WorkspaceDataset,
} from "@/types/staywise";
import {
  analyzeCustomer,
  DEFAULT_PREFERENCE_WEIGHTS,
  generateDeterministicRecommendations,
  simulateRetentionScenario,
} from "@/lib/analytics/engine";
import { buildLocalDemoRecords } from "@/lib/demo-data";
import { buildReportSnapshot } from "@/lib/reports/builder";
import { buildDeterministicNarrative } from "@/lib/ai/gemini";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const PREVIEW_STORAGE_KEY = "staywise_preview_dataset_v1";

function createInitialOfflineDataset(): WorkspaceDataset {
  const now = new Date().toISOString();
  const businessId = "preview-biz-1";
  return {
    business: {
      id: businessId,
      owner_id: "preview-user-1",
      name: "Northstar Commerce Workspace",
      industry: "Retail & E-Commerce",
      description: "Local interactive preview workspace",
      default_weights: { ...DEFAULT_PREFERENCE_WEIGHTS },
      demo_seeded: false,
      created_at: now,
      updated_at: now,
    },
    profile: {
      id: "preview-user-1",
      full_name: "Alex Morgan",
      email: "preview@staywise.local",
      created_at: now,
      updated_at: now,
    },
    customers: [],
    brands: [],
    analyses: [],
    analysisResults: [],
    recommendations: [],
    scenarios: [],
    reports: [],
    activityLogs: [
      {
        id: "preview-log-init",
        business_id: businessId,
        actor_id: "preview-user-1",
        action_type: "workspace_initialized",
        entity_type: "business",
        entity_id: businessId,
        summary: "Started local browser preview session",
        metadata: {},
        created_at: now,
      },
    ],
    isOfflineDemoMode: true,
    supabaseConfigured: false,
  };
}

export interface EnvStatus {
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
}

interface WorkspaceContextValue {
  dataset: WorkspaceDataset | null;
  env: EnvStatus;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  loadDemoData: () => Promise<{ ok: boolean; message: string }>;
  removeDemoData: () => Promise<{ ok: boolean; message: string }>;
  addCustomer: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; customer?: Customer }>;
  bulkImportCustomers: (customers: Record<string, unknown>[]) => Promise<{ ok: boolean; error?: string; count?: number }>;
  updateCustomer: (id: string, payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  deleteCustomer: (id: string) => Promise<{ ok: boolean; error?: string }>;
  addBrand: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; brand?: Brand }>;
  updateBrand: (id: string, payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  deleteBrand: (id: string) => Promise<{ ok: boolean; error?: string }>;
  runAnalysis: (payload: {
    title?: string;
    customerId?: string | null;
    brandIds: string[];
    weights: PreferenceWeights;
    includeAiNarrative: boolean;
  }) => Promise<{ ok: boolean; error?: string; analysis?: Analysis; notice?: string | null }>;
  deleteAnalysis: (id: string) => Promise<{ ok: boolean; error?: string }>;
  saveScenario: (payload: {
    name: string;
    target_brand_id: string;
    target_brand_name: string;
    adjustments: ScenarioAdjustments;
    notes?: string | null;
  }) => Promise<{ ok: boolean; error?: string; scenario?: Scenario }>;
  renameScenario: (id: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  deleteScenario: (id: string) => Promise<{ ok: boolean; error?: string }>;
  saveReport: (payload: {
    title: string;
    analysisId?: string | null;
    scenarioId?: string | null;
  }) => Promise<{ ok: boolean; error?: string; report?: Report }>;
  deleteReport: (id: string) => Promise<{ ok: boolean; error?: string }>;
  updateSettings: (payload: {
    full_name?: string;
    business_name?: string;
    industry?: string | null;
    description?: string | null;
    default_weights?: PreferenceWeights;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [dataset, setDataset] = React.useState<WorkspaceDataset | null>(null);
  const [env, setEnv] = React.useState<EnvStatus>({
    supabaseConfigured: true,
    geminiConfigured: false,
  });
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const persistOffline = React.useCallback((next: WorkspaceDataset) => {
    setDataset(next);
    try {
      localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const loadWorkspacePayload = React.useCallback(async () => {
    const res = await fetch("/api/workspace", { cache: "no-store" });
    if (res.status === 503) {
      const body = await res.json();
      const nextEnv: EnvStatus = body.env || {
        supabaseConfigured: false,
        geminiConfigured: false,
      };
      const hasPreviewCookie = document.cookie.includes("staywise_preview_mode=1");
      if (hasPreviewCookie) {
        const saved = localStorage.getItem(PREVIEW_STORAGE_KEY);
        let offlineDataset: WorkspaceDataset;
        if (saved) {
          offlineDataset = JSON.parse(saved) as WorkspaceDataset;
        } else {
          offlineDataset = createInitialOfflineDataset();
          localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(offlineDataset));
        }
        return { env: nextEnv, dataset: offlineDataset, error: null as string | null };
      }
      return {
        env: nextEnv,
        dataset: null as WorkspaceDataset | null,
        error: (body.error as string) || "Supabase is not configured.",
      };
    }

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return {
        env: null as EnvStatus | null,
        dataset: null as WorkspaceDataset | null,
        error: (body.error as string) || `Failed to load workspace (${res.status})`,
      };
    }

    const body = await res.json();
    return {
      env: (body.env as EnvStatus) || null,
      dataset: body as WorkspaceDataset,
      error: null as string | null,
    };
  }, []);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await loadWorkspacePayload();
      if (result.env) setEnv(result.env);
      setDataset(result.dataset);
      setError(result.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading workspace");
    } finally {
      setLoading(false);
    }
  }, [loadWorkspacePayload]);

  React.useEffect(() => {
    let active = true;
    loadWorkspacePayload()
      .then((result) => {
        if (!active) return;
        if (result.env) setEnv(result.env);
        setDataset(result.dataset);
        setError(result.error);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Network error loading workspace");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadWorkspacePayload]);

  const profileIdRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    profileIdRef.current = dataset?.profile.id ?? null;
  }, [dataset?.profile.id]);

  React.useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        profileIdRef.current = null;
        setDataset(null);
        setError(null);
      } else if (
        event === "SIGNED_IN" &&
        session?.user?.id &&
        profileIdRef.current &&
        session.user.id !== profileIdRef.current
      ) {
        profileIdRef.current = session.user.id;
        setDataset(null);
        void refresh();
      }
    });
    return () => {
      subscription.unsubscribe();
    };
  }, [refresh]);

  const loadDemoData = React.useCallback(async () => {
    if (!dataset) return { ok: false, message: "Workspace not initialized." };
    if (dataset.isOfflineDemoMode) {
      if (dataset.customers.some((c) => c.is_demo) || dataset.business.demo_seeded) {
        return { ok: false, message: "Demonstration data is already loaded." };
      }
      const { brands, customers } = buildLocalDemoRecords(dataset.business.id);
      const weights = dataset.business.default_weights || DEFAULT_PREFERENCE_WEIGHTS;
      const results = customers.map((c) => analyzeCustomer(c, brands, weights));
      const analysisId = `demo-analysis-${Date.now()}`;
      const now = new Date().toISOString();
      const analysis: Analysis = {
        id: analysisId,
        business_id: dataset.business.id,
        created_by: dataset.profile.id,
        title: "Demo Baseline Portfolio Analysis (Synthetic)",
        customer_id: null,
        weights,
        selected_brand_ids: brands.map((b) => b.id),
        ai_status: "deterministic_fallback",
        ai_provider: null,
        ai_narrative: buildDeterministicNarrative(dataset.business.name, results, brands, weights),
        overall_confidence: Math.round(
          results.reduce((s, r) => s + r.confidence_score, 0) / results.length
        ),
        is_demo: true,
        created_at: now,
        updated_at: now,
      };
      const recs: Recommendation[] = generateDeterministicRecommendations(
        dataset.business.id,
        analysisId,
        customers,
        brands,
        results,
        true
      ).map((r, i) => ({ ...r, id: `demo-rec-${i + 1}`, created_at: now }));

      const ownBrand = brands.find((b) => b.is_own_brand) || brands[0];
      const adjustments = {
        priceDelta: 0,
        deliveryDelta: 15,
        availabilityDelta: 10,
        serviceDelta: 0,
        qualityDelta: 0,
      };
      const sim = simulateRetentionScenario(customers, brands, ownBrand.id, adjustments, weights);
      const scenario: Scenario = {
        id: `demo-scenario-${Date.now()}`,
        business_id: dataset.business.id,
        created_by: dataset.profile.id,
        name: "Demo: +15 Delivery & +10 Availability SLA",
        target_brand_id: ownBrand.id,
        target_brand_name: ownBrand.name,
        adjustments,
        baseline_summary: sim.baselineSummary,
        proposed_summary: sim.proposedSummary,
        affected_customers: sim.affectedCustomers,
        notes: "Synthetic demonstration scenario illustrating logistics recovery.",
        is_demo: true,
        created_at: now,
        updated_at: now,
      };

      const next: WorkspaceDataset = {
        ...dataset,
        business: { ...dataset.business, demo_seeded: true },
        brands: [...brands, ...dataset.brands],
        customers: [...customers, ...dataset.customers],
        analyses: [analysis, ...dataset.analyses],
        analysisResults: [
          ...results.map((r) => ({ ...r, analysis_id: analysisId })),
          ...dataset.analysisResults,
        ],
        recommendations: [...recs, ...dataset.recommendations],
        scenarios: [scenario, ...dataset.scenarios],
        activityLogs: [
          {
            id: `log-${Date.now()}`,
            business_id: dataset.business.id,
            actor_id: dataset.profile.id,
            action_type: "demo_data_loaded",
            entity_type: "business",
            entity_id: dataset.business.id,
            summary: `Loaded ${customers.length} synthetic demo customers and ${brands.length} brands`,
            metadata: {},
            created_at: now,
          },
          ...dataset.activityLogs,
        ],
      };
      persistOffline(next);
      return { ok: true, message: "Loaded 15 synthetic customers and 4 brands." };
    }

    const res = await fetch("/api/demo-data", { method: "POST" });
    const body = await res.json();
    if (!res.ok) {
      return { ok: false, message: body.error || "Failed to load demonstration data." };
    }
    await refresh();
    return {
      ok: true,
      message: `Loaded ${body.customersAdded} synthetic customers and ${body.brandsAdded} brands.`,
    };
  }, [dataset, persistOffline, refresh]);

  const removeDemoData = React.useCallback(async () => {
    if (!dataset) return { ok: false, message: "Workspace not initialized." };
    if (dataset.isOfflineDemoMode) {
      const now = new Date().toISOString();
      const demoAnalysisIds = new Set(dataset.analyses.filter((a) => a.is_demo).map((a) => a.id));
      const next: WorkspaceDataset = {
        ...dataset,
        business: { ...dataset.business, demo_seeded: false },
        customers: dataset.customers.filter((c) => !c.is_demo),
        brands: dataset.brands.filter((b) => !b.is_demo),
        analyses: dataset.analyses.filter((a) => !a.is_demo),
        analysisResults: dataset.analysisResults.filter(
          (r) => !r.analysis_id || !demoAnalysisIds.has(r.analysis_id)
        ),
        recommendations: dataset.recommendations.filter((r) => !r.is_demo),
        scenarios: dataset.scenarios.filter((s) => !s.is_demo),
        reports: dataset.reports.filter((r) => !r.is_demo),
        activityLogs: [
          {
            id: `log-${Date.now()}`,
            business_id: dataset.business.id,
            actor_id: dataset.profile.id,
            action_type: "demo_data_removed",
            entity_type: "business",
            entity_id: dataset.business.id,
            summary: "Removed synthetic demonstration data",
            metadata: {},
            created_at: now,
          },
          ...dataset.activityLogs,
        ],
      };
      persistOffline(next);
      return { ok: true, message: "Synthetic demonstration data removed." };
    }

    const res = await fetch("/api/demo-data", { method: "DELETE" });
    const body = await res.json();
    if (!res.ok) {
      return { ok: false, message: body.error || "Failed to remove demonstration data." };
    }
    await refresh();
    return { ok: true, message: "Synthetic demonstration data removed." };
  }, [dataset, persistOffline, refresh]);

  const addCustomer = React.useCallback(
    async (payload: Record<string, unknown>) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        const now = new Date().toISOString();
        const customer: Customer = {
          id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          business_id: dataset.business.id,
          name: String(payload.name || ""),
          email: (payload.email as string | null) ?? null,
          segment: String(payload.segment || "General"),
          preferred_brand: (payload.preferred_brand as string | null) ?? null,
          purchase_frequency: (payload.purchase_frequency as number | null) ?? null,
          average_spending: (payload.average_spending as number | null) ?? null,
          price_sensitivity: (payload.price_sensitivity as number | null) ?? null,
          delivery_importance: (payload.delivery_importance as number | null) ?? null,
          availability_importance: (payload.availability_importance as number | null) ?? null,
          service_importance: (payload.service_importance as number | null) ?? null,
          quality_importance: (payload.quality_importance as number | null) ?? null,
          satisfaction_score: (payload.satisfaction_score as number | null) ?? null,
          loyalty_indicator: (payload.loyalty_indicator as number | null) ?? null,
          last_purchase_date: (payload.last_purchase_date as string | null) ?? null,
          notes: (payload.notes as string | null) ?? null,
          is_demo: false,
          created_at: now,
          updated_at: now,
        };
        persistOffline({
          ...dataset,
          customers: [customer, ...dataset.customers],
          activityLogs: [
            {
              id: `log-${Date.now()}`,
              business_id: dataset.business.id,
              actor_id: dataset.profile.id,
              action_type: "customer_created",
              entity_type: "customer",
              entity_id: customer.id,
              summary: `Added customer "${customer.name}"`,
              metadata: {},
              created_at: now,
            },
            ...dataset.activityLogs,
          ],
        });
        return { ok: true, customer };
      }

      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to create customer" };
      await refresh();
      return { ok: true, customer: body.customer as Customer };
    },
    [dataset, persistOffline, refresh]
  );

  const bulkImportCustomers = React.useCallback(
    async (customers: Record<string, unknown>[]) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        const now = new Date().toISOString();
        const created: Customer[] = customers.map((payload, idx) => ({
          id: `cust-${Date.now()}-${idx}`,
          business_id: dataset.business.id,
          name: String(payload.name || ""),
          email: (payload.email as string | null) ?? null,
          segment: String(payload.segment || "General"),
          preferred_brand: (payload.preferred_brand as string | null) ?? null,
          purchase_frequency: (payload.purchase_frequency as number | null) ?? null,
          average_spending: (payload.average_spending as number | null) ?? null,
          price_sensitivity: (payload.price_sensitivity as number | null) ?? null,
          delivery_importance: (payload.delivery_importance as number | null) ?? null,
          availability_importance: (payload.availability_importance as number | null) ?? null,
          service_importance: (payload.service_importance as number | null) ?? null,
          quality_importance: (payload.quality_importance as number | null) ?? null,
          satisfaction_score: (payload.satisfaction_score as number | null) ?? null,
          loyalty_indicator: (payload.loyalty_indicator as number | null) ?? null,
          last_purchase_date: (payload.last_purchase_date as string | null) ?? null,
          notes: (payload.notes as string | null) ?? null,
          is_demo: false,
          created_at: now,
          updated_at: now,
        }));
        persistOffline({
          ...dataset,
          customers: [...created, ...dataset.customers],
          activityLogs: [
            {
              id: `log-${Date.now()}`,
              business_id: dataset.business.id,
              actor_id: dataset.profile.id,
              action_type: "customers_imported",
              entity_type: "customer",
              entity_id: null,
              summary: `Imported ${created.length} customer records via CSV`,
              metadata: {},
              created_at: now,
            },
            ...dataset.activityLogs,
          ],
        });
        return { ok: true, count: created.length };
      }

      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customers }),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "CSV import failed" };
      await refresh();
      return { ok: true, count: body.customers?.length || customers.length };
    },
    [dataset, persistOffline, refresh]
  );

  const updateCustomer = React.useCallback(
    async (id: string, payload: Record<string, unknown>) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        const now = new Date().toISOString();
        persistOffline({
          ...dataset,
          customers: dataset.customers.map((c) =>
            c.id === id ? { ...c, ...payload, updated_at: now } : c
          ),
        });
        return { ok: true };
      }
      const res = await fetch(`/api/customers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to update customer" };
      await refresh();
      return { ok: true };
    },
    [dataset, persistOffline, refresh]
  );

  const deleteCustomer = React.useCallback(
    async (id: string) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        persistOffline({
          ...dataset,
          customers: dataset.customers.filter((c) => c.id !== id),
          analysisResults: dataset.analysisResults.filter((r) => r.customer_id !== id),
        });
        return { ok: true };
      }
      const res = await fetch(`/api/customers/${id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to delete customer" };
      await refresh();
      return { ok: true };
    },
    [dataset, persistOffline, refresh]
  );

  const addBrand = React.useCallback(
    async (payload: Record<string, unknown>) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        const now = new Date().toISOString();
        const brand: Brand = {
          id: `brand-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          business_id: dataset.business.id,
          name: String(payload.name || ""),
          description: (payload.description as string | null) ?? null,
          category: (payload.category as string | null) ?? "Direct Competitor",
          is_own_brand: Boolean(payload.is_own_brand),
          price_score: Number(payload.price_score ?? 70),
          delivery_score: Number(payload.delivery_score ?? 70),
          availability_score: Number(payload.availability_score ?? 70),
          service_score: Number(payload.service_score ?? 70),
          quality_score: Number(payload.quality_score ?? 70),
          reputation_score: Number(payload.reputation_score ?? 70),
          notes: (payload.notes as string | null) ?? null,
          is_demo: false,
          created_at: now,
          updated_at: now,
        };
        persistOffline({
          ...dataset,
          brands: [...dataset.brands, brand],
          activityLogs: [
            {
              id: `log-${Date.now()}`,
              business_id: dataset.business.id,
              actor_id: dataset.profile.id,
              action_type: "brand_created",
              entity_type: "brand",
              entity_id: brand.id,
              summary: `Added brand "${brand.name}"`,
              metadata: {},
              created_at: now,
            },
            ...dataset.activityLogs,
          ],
        });
        return { ok: true, brand };
      }

      const res = await fetch("/api/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to add brand" };
      await refresh();
      return { ok: true, brand: body.brand as Brand };
    },
    [dataset, persistOffline, refresh]
  );

  const updateBrand = React.useCallback(
    async (id: string, payload: Record<string, unknown>) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        const now = new Date().toISOString();
        persistOffline({
          ...dataset,
          brands: dataset.brands.map((b) =>
            b.id === id ? { ...b, ...payload, updated_at: now } : b
          ),
        });
        return { ok: true };
      }
      const res = await fetch(`/api/brands/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to update brand" };
      await refresh();
      return { ok: true };
    },
    [dataset, persistOffline, refresh]
  );

  const deleteBrand = React.useCallback(
    async (id: string) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        persistOffline({
          ...dataset,
          brands: dataset.brands.filter((b) => b.id !== id),
        });
        return { ok: true };
      }
      const res = await fetch(`/api/brands/${id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to delete brand" };
      await refresh();
      return { ok: true };
    },
    [dataset, persistOffline, refresh]
  );

  const runAnalysis = React.useCallback(
    async (payload: {
      title?: string;
      customerId?: string | null;
      brandIds: string[];
      weights: PreferenceWeights;
      includeAiNarrative: boolean;
    }) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        const selectedBrands = dataset.brands.filter((b) => payload.brandIds.includes(b.id));
        const selectedCustomers = payload.customerId
          ? dataset.customers.filter((c) => c.id === payload.customerId)
          : dataset.customers;

        if (selectedBrands.length === 0 || selectedCustomers.length === 0) {
          return { ok: false, error: "Select at least one customer and one brand." };
        }

        const results: CustomerAnalysisResult[] = selectedCustomers.map((c) =>
          analyzeCustomer(c, selectedBrands, payload.weights)
        );
        const overallConfidence = Math.round(
          results.reduce((s, r) => s + r.confidence_score, 0) / results.length
        );

        let aiRes: {
          status: "gemini" | "deterministic_fallback";
          provider: string | null;
          narrative: Analysis["ai_narrative"];
          notice?: string;
        } = {
          status: "deterministic_fallback",
          provider: null,
          narrative: buildDeterministicNarrative(
            dataset.business.name,
            results,
            selectedBrands,
            payload.weights
          ),
        };

        try {
          const resp = await fetch("/api/analysis/narrative", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              businessName: dataset.business.name,
              results,
              brands: selectedBrands,
              weights: payload.weights,
              includeAiNarrative: payload.includeAiNarrative,
            }),
          });
          if (resp.ok) {
            aiRes = await resp.json();
          }
        } catch {
          // Use deterministic fallback
        }

        const now = new Date().toISOString();
        const analysisId = `analysis-${Date.now()}`;
        const title =
          payload.title ||
          (payload.customerId
            ? `Agent Simulation: ${selectedCustomers[0].name}`
            : `Portfolio Analysis (${selectedCustomers.length} customers)`);
        const isDemo =
          selectedCustomers.some((c) => c.is_demo) || selectedBrands.some((b) => b.is_demo);

        const analysis: Analysis = {
          id: analysisId,
          business_id: dataset.business.id,
          created_by: dataset.profile.id,
          title,
          customer_id: payload.customerId || null,
          weights: payload.weights,
          selected_brand_ids: payload.brandIds,
          ai_status: aiRes.status,
          ai_provider: aiRes.provider,
          ai_narrative: aiRes.narrative,
          overall_confidence: overallConfidence,
          is_demo: isDemo,
          created_at: now,
          updated_at: now,
        };

        const recs: Recommendation[] = generateDeterministicRecommendations(
          dataset.business.id,
          analysisId,
          selectedCustomers,
          selectedBrands,
          results,
          isDemo
        ).map((r, i) => ({ ...r, id: `rec-${Date.now()}-${i}`, created_at: now }));

        persistOffline({
          ...dataset,
          analyses: [analysis, ...dataset.analyses],
          analysisResults: [
            ...results.map((r) => ({ ...r, analysis_id: analysisId })),
            ...dataset.analysisResults,
          ],
          recommendations: [...recs, ...dataset.recommendations],
          activityLogs: [
            {
              id: `log-${Date.now()}`,
              business_id: dataset.business.id,
              actor_id: dataset.profile.id,
              action_type: "analysis_completed",
              entity_type: "analysis",
              entity_id: analysisId,
              summary: `Completed "${title}"`,
              metadata: {},
              created_at: now,
            },
            ...dataset.activityLogs,
          ],
        });

        return { ok: true, analysis, notice: aiRes.notice || null };
      }

      const res = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Analysis failed" };
      await refresh();
      return {
        ok: true,
        analysis: body.analysis as Analysis,
        notice: body.notice || null,
      };
    },
    [dataset, persistOffline, refresh]
  );

  const deleteAnalysis = React.useCallback(
    async (id: string) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        persistOffline({
          ...dataset,
          analyses: dataset.analyses.filter((a) => a.id !== id),
          analysisResults: dataset.analysisResults.filter((r) => r.analysis_id !== id),
        });
        return { ok: true };
      }
      const res = await fetch(`/api/analysis/${id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to delete analysis" };
      await refresh();
      return { ok: true };
    },
    [dataset, persistOffline, refresh]
  );

  const saveScenario = React.useCallback(
    async (payload: {
      name: string;
      target_brand_id: string;
      target_brand_name: string;
      adjustments: ScenarioAdjustments;
      notes?: string | null;
    }) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        const now = new Date().toISOString();
        const weights = dataset.business.default_weights || DEFAULT_PREFERENCE_WEIGHTS;
        const sim = simulateRetentionScenario(
          dataset.customers,
          dataset.brands,
          payload.target_brand_id,
          payload.adjustments,
          weights
        );
        const scenario: Scenario = {
          id: `scenario-${Date.now()}`,
          business_id: dataset.business.id,
          created_by: dataset.profile.id,
          name: payload.name,
          target_brand_id: sim.targetBrand.id,
          target_brand_name: sim.targetBrand.name,
          adjustments: payload.adjustments,
          baseline_summary: sim.baselineSummary,
          proposed_summary: sim.proposedSummary,
          affected_customers: sim.affectedCustomers,
          notes: payload.notes ?? null,
          is_demo: dataset.customers.some((c) => c.is_demo),
          created_at: now,
          updated_at: now,
        };
        persistOffline({
          ...dataset,
          scenarios: [scenario, ...dataset.scenarios],
          activityLogs: [
            {
              id: `log-${Date.now()}`,
              business_id: dataset.business.id,
              actor_id: dataset.profile.id,
              action_type: "scenario_saved",
              entity_type: "scenario",
              entity_id: scenario.id,
              summary: `Saved Retention Lab scenario "${scenario.name}"`,
              metadata: {},
              created_at: now,
            },
            ...dataset.activityLogs,
          ],
        });
        return { ok: true, scenario };
      }

      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to save scenario" };
      await refresh();
      return { ok: true, scenario: body.scenario as Scenario };
    },
    [dataset, persistOffline, refresh]
  );

  const renameScenario = React.useCallback(
    async (id: string, name: string) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        persistOffline({
          ...dataset,
          scenarios: dataset.scenarios.map((s) =>
            s.id === id ? { ...s, name, updated_at: new Date().toISOString() } : s
          ),
        });
        return { ok: true };
      }
      const res = await fetch(`/api/scenarios/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to rename scenario" };
      await refresh();
      return { ok: true };
    },
    [dataset, persistOffline, refresh]
  );

  const deleteScenario = React.useCallback(
    async (id: string) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        persistOffline({
          ...dataset,
          scenarios: dataset.scenarios.filter((s) => s.id !== id),
        });
        return { ok: true };
      }
      const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to delete scenario" };
      await refresh();
      return { ok: true };
    },
    [dataset, persistOffline, refresh]
  );

  const saveReport = React.useCallback(
    async (payload: {
      title: string;
      analysisId?: string | null;
      scenarioId?: string | null;
    }) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        const now = new Date().toISOString();
        const snapshot = buildReportSnapshot({
          business: dataset.business,
          customers: dataset.customers,
          brands: dataset.brands,
          analyses: dataset.analyses,
          analysisResults: dataset.analysisResults,
          recommendations: dataset.recommendations,
          scenarios: dataset.scenarios,
          selectedAnalysisId: payload.analysisId,
          selectedScenarioId: payload.scenarioId,
        });
        const report: Report = {
          id: `report-${Date.now()}`,
          business_id: dataset.business.id,
          created_by: dataset.profile.id,
          title: payload.title,
          analysis_id: payload.analysisId ?? null,
          scenario_id: payload.scenarioId ?? null,
          report_snapshot: snapshot,
          emailed_to: null,
          emailed_at: null,
          is_demo: snapshot.isDemoIncluded,
          created_at: now,
        };
        persistOffline({
          ...dataset,
          reports: [report, ...dataset.reports],
          activityLogs: [
            {
              id: `log-${Date.now()}`,
              business_id: dataset.business.id,
              actor_id: dataset.profile.id,
              action_type: "report_saved",
              entity_type: "report",
              entity_id: report.id,
              summary: `Generated and saved report "${report.title}"`,
              metadata: {},
              created_at: now,
            },
            ...dataset.activityLogs,
          ],
        });
        return { ok: true, report };
      }

      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to save report" };
      await refresh();
      return { ok: true, report: body.report as Report };
    },
    [dataset, persistOffline, refresh]
  );

  const deleteReport = React.useCallback(
    async (id: string) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        persistOffline({
          ...dataset,
          reports: dataset.reports.filter((r) => r.id !== id),
        });
        return { ok: true };
      }
      const res = await fetch(`/api/reports/${id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to delete report" };
      await refresh();
      return { ok: true };
    },
    [dataset, persistOffline, refresh]
  );

  const updateSettings = React.useCallback(
    async (payload: {
      full_name?: string;
      business_name?: string;
      industry?: string | null;
      description?: string | null;
      default_weights?: PreferenceWeights;
    }) => {
      if (!dataset) return { ok: false, error: "Workspace not loaded" };
      if (dataset.isOfflineDemoMode) {
        const now = new Date().toISOString();
        persistOffline({
          ...dataset,
          profile: {
            ...dataset.profile,
            full_name: payload.full_name ?? dataset.profile.full_name,
            updated_at: now,
          },
          business: {
            ...dataset.business,
            name: payload.business_name ?? dataset.business.name,
            industry:
              payload.industry !== undefined ? payload.industry : dataset.business.industry,
            description:
              payload.description !== undefined
                ? payload.description
                : dataset.business.description,
            default_weights: payload.default_weights ?? dataset.business.default_weights,
            updated_at: now,
          },
        });
        return { ok: true };
      }

      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error || "Failed to save settings" };
      await refresh();
      return { ok: true };
    },
    [dataset, persistOffline, refresh]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        dataset,
        env,
        loading,
        error,
        refresh,
        loadDemoData,
        removeDemoData,
        addCustomer,
        bulkImportCustomers,
        updateCustomer,
        deleteCustomer,
        addBrand,
        updateBrand,
        deleteBrand,
        runAnalysis,
        deleteAnalysis,
        saveScenario,
        renameScenario,
        deleteScenario,
        saveReport,
        deleteReport,
        updateSettings,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = React.useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return ctx;
}
