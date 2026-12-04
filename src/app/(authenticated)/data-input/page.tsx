"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  DatabaseZap,
  Plus,
  Scale,
  Sparkles,
  Upload,
} from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import {
  PageHeader,
  WorkspaceErrorState,
  WorkspaceLoadingSkeleton,
} from "@/components/layout/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { CustomerFormModal } from "@/components/customers/customer-form-modal";
import { CsvImportModal } from "@/components/customers/csv-import-modal";
import { BrandFormModal } from "@/components/competitors/brand-form-modal";
import { DEFAULT_PREFERENCE_WEIGHTS } from "@/lib/analytics/engine";
import type { PreferenceWeights } from "@/types/staywise";

export default function DataInputPage() {
  const router = useRouter();
  const {
    dataset,
    loading,
    error,
    refresh,
    loadDemoData,
    addCustomer,
    bulkImportCustomers,
    addBrand,
    updateSettings,
    runAnalysis,
  } = useWorkspace();
  const { pushToast } = useToast();

  const [weightsOverride, setWeightsOverride] = React.useState<PreferenceWeights | null>(
    null
  );
  const [includeAi, setIncludeAi] = React.useState(true);
  const [analysisTitle, setAnalysisTitle] = React.useState("Workspace Retention Analysis");
  const [customerModalOpen, setCustomerModalOpen] = React.useState(false);
  const [csvModalOpen, setCsvModalOpen] = React.useState(false);
  const [brandModalOpen, setBrandModalOpen] = React.useState(false);
  const [running, setRunning] = React.useState(false);
  const [savingWeights, setSavingWeights] = React.useState(false);
  const [seedingDemo, setSeedingDemo] = React.useState(false);

  const weights =
    weightsOverride ?? dataset?.business.default_weights ?? DEFAULT_PREFERENCE_WEIGHTS;

  if (loading) return <WorkspaceLoadingSkeleton />;
  if (error || !dataset) {
    return (
      <WorkspaceErrorState
        error={error || "Workspace unavailable"}
        onRetry={refresh}
      />
    );
  }

  const { business, customers, brands } = dataset;
  const weightSum =
    weights.price +
    weights.delivery +
    weights.availability +
    weights.service +
    weights.quality;
  const isSumValid = Math.abs(weightSum - 100) <= 0.5;

  const handleWeightChange = (key: keyof PreferenceWeights, rawVal: string) => {
    const val = Math.max(0, Math.min(100, Number(rawVal) || 0));
    setWeightsOverride({ ...weights, [key]: val });
  };

  const handleNormalizeWeights = () => {
    if (weightSum <= 0) {
      setWeightsOverride({ ...DEFAULT_PREFERENCE_WEIGHTS });
      return;
    }
    const factor = 100 / weightSum;
    const p = Math.round(weights.price * factor);
    const d = Math.round(weights.delivery * factor);
    const a = Math.round(weights.availability * factor);
    const s = Math.round(weights.service * factor);
    const q = Math.max(0, 100 - (p + d + a + s));
    setWeightsOverride({ price: p, delivery: d, availability: a, service: s, quality: q });
  };

  const handleSaveDefaultWeights = async () => {
    if (!isSumValid) {
      pushToast({
        type: "error",
        title: "Invalid weights",
        description: "Weights must sum to 100% before saving.",
      });
      return;
    }
    setSavingWeights(true);
    const res = await updateSettings({ default_weights: weights });
    setSavingWeights(false);
    pushToast({
      type: res.ok ? "success" : "error",
      title: res.ok ? "Default weights saved" : "Save failed",
      description: res.ok
        ? "Workspace preference weights updated."
        : res.error,
    });
  };

  const handleRunAnalysis = async () => {
    if (!isSumValid) {
      pushToast({
        type: "error",
        title: "Weights must sum to 100%",
        description: "Use Normalize to 100% or adjust sliders manually.",
      });
      return;
    }
    if (customers.length === 0 || brands.length === 0) {
      pushToast({
        type: "error",
        title: "Dataset incomplete",
        description: "Add at least one customer and one brand first.",
      });
      return;
    }
    setRunning(true);
    await updateSettings({ default_weights: weights });
    const res = await runAnalysis({
      title: analysisTitle.trim() || "Workspace Retention Analysis",
      customerId: null,
      brandIds: brands.map((b) => b.id),
      weights,
      includeAiNarrative: includeAi,
    });
    setRunning(false);
    if (!res.ok || !res.analysis) {
      pushToast({
        type: "error",
        title: "Analysis failed",
        description: res.error || "Unable to complete analysis.",
      });
      return;
    }
    pushToast({
      type: "success",
      title: "Analysis complete",
      description: res.notice || "Saved full portfolio analysis.",
    });
    router.push(`/analysis/${res.analysis.id}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Guided Data Input &amp; Analysis Setup"
        subtitle="Configure workspace data, preference weighting, and launch a reproducible retention analysis."
      />

      {/* Step 1: Workspace & Quick Seed */}
      <Card>
        <CardHeader>
          <CardTitle>Step 1 · Workspace Selection</CardTitle>
          <CardDescription>
            Active workspace: <strong className="text-[#101827]">{business.name}</strong> ({business.industry || "Retail & E-Commerce"})
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#40536A]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4 text-[#168C83]" aria-hidden="true" />
              {customers.length} Customer(s) ready
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4 text-[#168C83]" aria-hidden="true" />
              {brands.length} Brand(s) configured
            </span>
          </div>
          {!business.demo_seeded && (
            <Button
              variant="teal"
              size="sm"
              loading={seedingDemo}
              onClick={async () => {
                setSeedingDemo(true);
                const res = await loadDemoData();
                setSeedingDemo(false);
                pushToast({
                  type: res.ok ? "success" : "info",
                  title: res.ok ? "Demo data loaded" : "Demo data",
                  description: res.message,
                });
              }}
            >
              <DatabaseZap className="h-4 w-4" aria-hidden="true" />
              Load 15 Demo Customers &amp; 4 Brands
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Step 2 & Step 3: Customers & Competitors */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Step 2 · Customer Data</CardTitle>
            <CardDescription>
              Add individual customer profiles or upload a validated CSV file.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button onClick={() => setCustomerModalOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Customer
            </Button>
            <Button variant="secondary" onClick={() => setCsvModalOpen(true)}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload CSV
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Step 3 · Competitor &amp; Own Brand Data</CardTitle>
            <CardDescription>
              Define your own brand and competitors on a 0–100 scale.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button onClick={() => setBrandModalOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Brand / Competitor
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Step 4: Preference Weighting */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Step 4 · Importance Weights (Must Sum to 100%)</CardTitle>
              <CardDescription>
                Weights are stored with each analysis run so historical scores are 100% reproducible.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  isSumValid
                    ? "bg-[#DCFCE7] text-[#15803D]"
                    : "bg-[#FEE2E2] text-[#B91C1C]"
                }`}
              >
                Total: {weightSum}%
              </span>
              {!isSumValid && (
                <Button variant="secondary" size="sm" onClick={handleNormalizeWeights}>
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  Normalize to 100%
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {!isSumValid && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Weights currently sum to {weightSum}%. Adjust values or click &ldquo;Normalize to 100%&rdquo;.
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                { key: "price", label: "Price Weight (%)" },
                { key: "delivery", label: "Delivery Weight (%)" },
                { key: "availability", label: "Availability Weight (%)" },
                { key: "service", label: "Service Weight (%)" },
                { key: "quality", label: "Quality Weight (%)" },
              ] as const
            ).map((item) => (
              <div key={item.key} className="rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] p-3">
                <label
                  htmlFor={`w-${item.key}`}
                  className="block text-xs font-semibold text-[#101827]"
                >
                  {item.label}
                </label>
                <input
                  id={`w-${item.key}`}
                  type="number"
                  min={0}
                  max={100}
                  value={weights[item.key]}
                  onChange={(e) => handleWeightChange(item.key, e.target.value)}
                  className="mt-2 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-sm font-semibold text-[#101827]"
                />
              </div>
            ))}
          </div>

          <div className="grid gap-4 border-t border-[#EDF1F5] pt-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="run-title"
                className="block text-xs font-semibold text-[#101827]"
              >
                Analysis Run Title
              </label>
              <input
                id="run-title"
                type="text"
                value={analysisTitle}
                onChange={(e) => setAnalysisTitle(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#101827]"
              />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2.5 text-xs font-medium text-[#101827] pb-2">
                <input
                  type="checkbox"
                  checked={includeAi}
                  onChange={(e) => setIncludeAi(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] accent-[#168C83]"
                />
                Generate Gemini AI executive narrative (falls back deterministically if unset)
              </label>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => setWeightsOverride({ ...DEFAULT_PREFERENCE_WEIGHTS })}
            >
              Reset Defaults (25/25/20/15/15)
            </Button>
            <Button
              variant="secondary"
              onClick={handleSaveDefaultWeights}
              loading={savingWeights}
              disabled={!isSumValid}
            >
              Save Default Weights
            </Button>
            <Button
              variant="teal"
              onClick={handleRunAnalysis}
              loading={running}
              disabled={!isSumValid || customers.length === 0 || brands.length === 0}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Review &amp; Run Analysis
            </Button>
          </div>
        </CardContent>
      </Card>

      <CustomerFormModal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        brands={brands}
        onSubmit={async (payload) => {
          const res = await addCustomer(payload);
          if (res.ok) {
            pushToast({ type: "success", title: "Customer added" });
          }
          return res;
        }}
      />

      <CsvImportModal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        existingCustomers={customers}
        onImport={async (rows) => {
          const res = await bulkImportCustomers(rows);
          if (res.ok) {
            pushToast({
              type: "success",
              title: "CSV imported",
              description: `Added ${res.count || rows.length} customer(s).`,
            });
          }
          return res;
        }}
      />

      <BrandFormModal
        open={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        onSubmit={async (payload) => {
          const res = await addBrand(payload);
          if (res.ok) {
            pushToast({ type: "success", title: "Brand added" });
          }
          return res;
        }}
      />
    </div>
  );
}
