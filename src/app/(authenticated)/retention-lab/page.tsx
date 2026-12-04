"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookmarkPlus,
  FlaskConical,
  Info,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import { RiskBadge } from "@/components/ui/risk-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog, ModalDialog } from "@/components/ui/dialog";
import { ChartContainer } from "@/components/charts/chart-container";
import { RelativeDate } from "@/components/ui/relative-date";
import { useToast } from "@/components/ui/toast";
import {
  DEFAULT_PREFERENCE_WEIGHTS,
  simulateRetentionScenario,
} from "@/lib/analytics/engine";
import type { Scenario, ScenarioAdjustments } from "@/types/staywise";

const INITIAL_ADJUSTMENTS: ScenarioAdjustments = {
  priceDelta: 0,
  deliveryDelta: 0,
  availabilityDelta: 0,
  serviceDelta: 0,
  qualityDelta: 0,
};

export default function RetentionLabPage() {
  const {
    dataset,
    loading,
    error,
    refresh,
    saveScenario,
    renameScenario,
    deleteScenario,
  } = useWorkspace();
  const { pushToast } = useToast();

  const [targetBrandIdOverride, setTargetBrandIdOverride] = React.useState<string | null>(
    null
  );
  const [adjustments, setAdjustments] =
    React.useState<ScenarioAdjustments>(INITIAL_ADJUSTMENTS);
  const [saveOpen, setSaveOpen] = React.useState(false);
  const [scenarioName, setScenarioName] = React.useState("");
  const [scenarioNotes, setScenarioNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [renameTarget, setRenameTarget] = React.useState<Scenario | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [renaming, setRenaming] = React.useState(false);

  const [deleteTarget, setDeleteTarget] = React.useState<Scenario | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [compareIds, setCompareIds] = React.useState<string[]>([]);

  const customers = React.useMemo(() => dataset?.customers ?? [], [dataset?.customers]);
  const brands = React.useMemo(() => dataset?.brands ?? [], [dataset?.brands]);
  const scenarios = dataset?.scenarios ?? [];
  const weights = dataset?.business.default_weights || DEFAULT_PREFERENCE_WEIGHTS;

  const targetBrandId = React.useMemo(() => {
    if (targetBrandIdOverride && brands.some((b) => b.id === targetBrandIdOverride)) {
      return targetBrandIdOverride;
    }
    const own = brands.find((b) => b.is_own_brand) || brands[0];
    return own?.id ?? "";
  }, [brands, targetBrandIdOverride]);

  const simulation = React.useMemo(() => {
    if (customers.length === 0 || brands.length === 0 || !targetBrandId) return null;
    try {
      return simulateRetentionScenario(
        customers,
        brands,
        targetBrandId,
        adjustments,
        weights
      );
    } catch {
      return null;
    }
  }, [customers, brands, targetBrandId, adjustments, weights]);

  if (loading) return <WorkspaceLoadingSkeleton />;
  if (error || !dataset) {
    return (
      <WorkspaceErrorState
        error={error || "Workspace unavailable"}
        onRetry={refresh}
      />
    );
  }

  const comparisonChartData = simulation
    ? [
        {
          tier: "Low Risk",
          Baseline: simulation.baselineSummary.lowRiskCount,
          Proposed: simulation.proposedSummary.lowRiskCount,
        },
        {
          tier: "Medium Risk",
          Baseline: simulation.baselineSummary.mediumRiskCount,
          Proposed: simulation.proposedSummary.mediumRiskCount,
        },
        {
          tier: "High Risk",
          Baseline: simulation.baselineSummary.highRiskCount,
          Proposed: simulation.proposedSummary.highRiskCount,
        },
        {
          tier: "Agent #1 Wins",
          Baseline: simulation.baselineSummary.firstChoiceCount,
          Proposed: simulation.proposedSummary.firstChoiceCount,
        },
      ]
    : [];

  const riskDelta = simulation
    ? Number(
        (
          simulation.proposedSummary.averageSwitchingRisk -
          simulation.baselineSummary.averageSwitchingRisk
        ).toFixed(1)
      )
    : 0;

  const scoreDelta = simulation
    ? Number(
        (
          simulation.proposedSummary.averageTargetBrandScore -
          simulation.baselineSummary.averageTargetBrandScore
        ).toFixed(1)
      )
    : 0;

  const improvedCustomersCount = simulation
    ? simulation.affectedCustomers.filter(
        (c) =>
          c.proposedRiskScore < c.baselineRiskScore ||
          c.proposedRiskCategory !== c.baselineRiskCategory
      ).length
    : 0;

  const handleSaveScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simulation || !scenarioName.trim()) return;
    setSaving(true);
    const res = await saveScenario({
      name: scenarioName.trim(),
      target_brand_id: simulation.targetBrand.id,
      target_brand_name: simulation.targetBrand.name,
      adjustments,
      notes: scenarioNotes.trim() || null,
    });
    setSaving(false);
    if (!res.ok) {
      pushToast({
        type: "error",
        title: "Save failed",
        description: res.error,
      });
      return;
    }
    setSaveOpen(false);
    setScenarioName("");
    setScenarioNotes("");
    pushToast({
      type: "success",
      title: "Scenario saved",
      description: "Saved simulation snapshot without altering baseline brand records.",
    });
  };

  const handleLoadScenario = (s: Scenario) => {
    if (s.target_brand_id && brands.some((b) => b.id === s.target_brand_id)) {
      setTargetBrandIdOverride(s.target_brand_id);
    }
    setAdjustments(s.adjustments);
    pushToast({
      type: "info",
      title: "Scenario loaded",
      description: `Applied adjustments from "${s.name}".`,
    });
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev.slice(-1), id]
    );
  };

  const comparedScenarios = scenarios.filter((s) => compareIds.includes(s.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Retention Lab — Interactive What-If Simulator"
        subtitle="Explore how operational improvements shift customer brand rankings and switching-risk indicators."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => setAdjustments(INITIAL_ADJUSTMENTS)}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Sliders
            </Button>
            <Button
              variant="teal"
              disabled={!simulation}
              onClick={() => {
                setScenarioName(
                  `${simulation?.targetBrand.name || "Brand"} Scenario (${new Date().toLocaleDateString()})`
                );
                setSaveOpen(true);
              }}
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              Save Scenario
            </Button>
          </div>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-[#D8E0E8] bg-white p-3.5 text-xs text-[#40536A]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#168C83]" aria-hidden="true" />
        <span>
          <strong className="text-[#101827]">Non-Destructive Simulation:</strong>{" "}
          Results below are simulated estimates to help evaluate strategic options. They
          never overwrite baseline competitor or brand records and do not guarantee future
          retention outcomes.
        </span>
      </div>

      {!simulation ? (
        <EmptyState
          icon={FlaskConical}
          title="Add customers and brands to launch Retention Lab"
          description="Retention Lab needs at least one customer and one brand to run interactive what-if simulations."
          action={
            <Link
              href="/data-input"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#40536A] px-4 text-sm font-medium text-white"
            >
              Setup Data
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Controls */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Scenario Controls</CardTitle>
                <CardDescription>
                  Adjust performance deltas (-30 to +35 pts, clamped 0–100)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label
                    htmlFor="lab-target-brand"
                    className="block text-xs font-semibold text-[#101827]"
                  >
                    Target Brand to Adjust
                  </label>
                  <select
                    id="lab-target-brand"
                    value={targetBrandId}
                    onChange={(e) => setTargetBrandIdOverride(e.target.value)}
                    className="mt-1 block h-10 w-full rounded-lg border border-[#D8E0E8] bg-white px-3 text-sm text-[#101827]"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} {b.is_own_brand ? "(Your Brand)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {(
                  [
                    {
                      key: "deliveryDelta",
                      label: "Delivery Performance",
                      base: simulation.targetBrand.delivery_score,
                    },
                    {
                      key: "priceDelta",
                      label: "Price Competitiveness",
                      base: simulation.targetBrand.price_score,
                    },
                    {
                      key: "availabilityDelta",
                      label: "Product Availability",
                      base: simulation.targetBrand.availability_score,
                    },
                    {
                      key: "serviceDelta",
                      label: "Customer Service",
                      base: simulation.targetBrand.service_score,
                    },
                    {
                      key: "qualityDelta",
                      label: "Product Quality",
                      base: simulation.targetBrand.quality_score,
                    },
                  ] as const
                ).map((ctrl) => {
                  const delta = adjustments[ctrl.key];
                  const nextScore = Math.max(0, Math.min(100, ctrl.base + delta));
                  return (
                    <div key={ctrl.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor={`slider-${ctrl.key}`}
                          className="font-semibold text-[#101827]"
                        >
                          {ctrl.label}
                        </label>
                        <span className="font-mono text-[#40536A]">
                          {ctrl.base} →{" "}
                          <strong className="text-[#168C83]">{nextScore}</strong> (
                          {delta >= 0 ? `+${delta}` : delta} pts)
                        </span>
                      </div>
                      <input
                        id={`slider-${ctrl.key}`}
                        type="range"
                        min={-30}
                        max={35}
                        step={1}
                        value={delta}
                        onChange={(e) =>
                          setAdjustments((prev) => ({
                            ...prev,
                            [ctrl.key]: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#168C83] cursor-pointer"
                      />
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Right Live Impact Metrics & Chart */}
            <div className="space-y-6 lg:col-span-7">
              <div className="grid gap-4 sm:grid-cols-3">
                <Card>
                  <CardContent>
                    <p className="text-xs font-medium text-[#64748B]">
                      Brand Weighted Score
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[#101827]">
                      {simulation.proposedSummary.averageTargetBrandScore.toFixed(1)}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Baseline: {simulation.baselineSummary.averageTargetBrandScore.toFixed(1)} (
                      <span
                        className={
                          scoreDelta >= 0 ? "font-semibold text-[#15803D]" : "font-semibold text-[#B91C1C]"
                        }
                      >
                        {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta}
                      </span>
                      )
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent>
                    <p className="text-xs font-medium text-[#64748B]">
                      Avg Switching Risk
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[#101827]">
                      {simulation.proposedSummary.averageSwitchingRisk.toFixed(1)}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Baseline: {simulation.baselineSummary.averageSwitchingRisk.toFixed(1)} (
                      <span
                        className={
                          riskDelta <= 0 ? "font-semibold text-[#15803D]" : "font-semibold text-[#B91C1C]"
                        }
                      >
                        {riskDelta > 0 ? `+${riskDelta}` : riskDelta}
                      </span>
                      )
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent>
                    <p className="text-xs font-medium text-[#64748B]">
                      Agent #1 Wins
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[#168C83]">
                      {simulation.proposedSummary.firstChoiceCount} / {customers.length}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Baseline: {simulation.baselineSummary.firstChoiceCount} ·{" "}
                      {improvedCustomersCount} improved
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Before vs. After Risk &amp; Preference Shift</CardTitle>
                  <CardDescription>
                    Simulated comparison across all {customers.length} evaluated customers
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ChartContainer
                    label="Before and after simulation bar chart"
                    height={250}
                    summary={`Compares baseline vs proposed customer counts across risk tiers and #1 brand wins for ${simulation.targetBrand.name}.`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={comparisonChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="tier" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="Baseline" fill="#64748B" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Proposed" fill="#168C83" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Affected Customers Table */}
          <Card>
            <CardHeader>
              <CardTitle>Customer-Level Simulation Impact</CardTitle>
              <CardDescription>
                Shows before-and-after risk scores and #1 ranked brand per customer
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                tabIndex={0}
                role="region"
                aria-label="Affected customers simulation table"
                className="table-scroll-region"
              >
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-[#D8E0E8] bg-[#FAFBFC] font-semibold uppercase text-[#40536A]">
                    <tr>
                      <th scope="col" className="px-3 py-2.5">Customer</th>
                      <th scope="col" className="px-3 py-2.5">Segment</th>
                      <th scope="col" className="px-3 py-2.5">Baseline Risk</th>
                      <th scope="col" className="px-3 py-2.5">Proposed Risk</th>
                      <th scope="col" className="px-3 py-2.5">Baseline #1 Brand</th>
                      <th scope="col" className="px-3 py-2.5">Proposed #1 Brand</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF1F5]">
                    {simulation.affectedCustomers.map((row) => (
                      <tr key={row.customerId} className="hover:bg-[#FAFBFC]">
                        <td className="px-3 py-2.5 font-medium text-[#101827]">
                          {row.customerName}
                        </td>
                        <td className="px-3 py-2.5 text-[#64748B]">{row.segment}</td>
                        <td className="px-3 py-2.5">
                          <RiskBadge
                            category={row.baselineRiskCategory}
                            score={row.baselineRiskScore}
                            showScore
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <RiskBadge
                            category={row.proposedRiskCategory}
                            score={row.proposedRiskScore}
                            showScore
                          />
                        </td>
                        <td className="px-3 py-2.5 text-[#40536A]">
                          {row.baselineBestBrand}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-[#168C83]">
                          {row.proposedBestBrand}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Saved Scenarios & Side-by-Side Comparison */}
          <Card>
            <CardHeader>
              <CardTitle>Saved Scenarios ({scenarios.length})</CardTitle>
              <CardDescription>
                Load a saved scenario, rename it, or select two scenarios to compare side-by-side
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {scenarios.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#64748B]">
                  No scenarios saved yet. Adjust the sliders above and click &ldquo;Save Scenario&rdquo;.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {scenarios.map((sc) => {
                    const isComparing = compareIds.includes(sc.id);
                    return (
                      <div
                        key={sc.id}
                        className={`rounded-xl border p-4 space-y-2 ${
                          isComparing
                            ? "border-[#6575B8] bg-[#EEF2FF]/40"
                            : "border-[#D8E0E8] bg-[#FAFBFC]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-[#101827]">
                              {sc.name}
                            </h3>
                            <p className="text-[11px] text-[#64748B]">
                              {sc.target_brand_name} · <RelativeDate date={sc.created_at} />
                            </p>
                          </div>
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#40536A] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isComparing}
                              onChange={() => toggleCompare(sc.id)}
                              className="accent-[#6575B8]"
                            />
                            Compare
                          </label>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div className="rounded-lg bg-white p-2 border border-[#E2E8F0]">
                            <span className="block text-[10px] text-[#64748B]">Avg Risk</span>
                            <span className="font-semibold text-[#101827]">
                              {sc.baseline_summary.averageSwitchingRisk} →{" "}
                              {sc.proposed_summary.averageSwitchingRisk}
                            </span>
                          </div>
                          <div className="rounded-lg bg-white p-2 border border-[#E2E8F0]">
                            <span className="block text-[10px] text-[#64748B]">Score</span>
                            <span className="font-semibold text-[#101827]">
                              {sc.baseline_summary.averageTargetBrandScore} →{" "}
                              {sc.proposed_summary.averageTargetBrandScore}
                            </span>
                          </div>
                          <div className="rounded-lg bg-white p-2 border border-[#E2E8F0]">
                            <span className="block text-[10px] text-[#64748B]">#1 Wins</span>
                            <span className="font-semibold text-[#168C83]">
                              {sc.baseline_summary.firstChoiceCount} →{" "}
                              {sc.proposed_summary.firstChoiceCount}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap justify-end gap-2 pt-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleLoadScenario(sc)}
                          >
                            Load Sliders
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setRenameTarget(sc);
                              setRenameValue(sc.name);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Rename
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setDeleteTarget(sc)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {comparedScenarios.length === 2 && (
                <div className="rounded-xl border border-[#6575B8] bg-white p-4">
                  <h3 className="text-sm font-semibold text-[#101827]">
                    Side-by-Side Scenario Comparison
                  </h3>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2 text-xs">
                    {comparedScenarios.map((sc) => (
                      <div key={sc.id} className="rounded-lg bg-[#FAFBFC] p-3 space-y-1">
                        <p className="font-semibold text-[#26364A]">{sc.name}</p>
                        <p>
                          Target Brand: <strong>{sc.target_brand_name}</strong>
                        </p>
                        <p>
                          Proposed Weighted Score:{" "}
                          <strong>{sc.proposed_summary.averageTargetBrandScore}</strong>
                        </p>
                        <p>
                          Proposed Avg Switching Risk:{" "}
                          <strong>{sc.proposed_summary.averageSwitchingRisk}</strong>
                        </p>
                        <p>
                          High Risk Count:{" "}
                          <strong>{sc.proposed_summary.highRiskCount}</strong> · First-Choice
                          Wins: <strong>{sc.proposed_summary.firstChoiceCount}</strong>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Save Scenario Dialog */}
      <ModalDialog
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Save Retention Lab Scenario"
        description="Store this what-if simulation without modifying baseline brand scores."
      >
        <form onSubmit={handleSaveScenario} className="space-y-4">
          <div>
            <label htmlFor="sc-name" className="block text-xs font-semibold text-[#101827]">
              Scenario name
            </label>
            <input
              id="sc-name"
              type="text"
              required
              autoFocus
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
          </div>
          <div>
            <label htmlFor="sc-notes" className="block text-xs font-semibold text-[#101827]">
              Notes (optional)
            </label>
            <textarea
              id="sc-notes"
              rows={2}
              value={scenarioNotes}
              onChange={(e) => setScenarioNotes(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setSaveOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="teal" loading={saving}>
              Save Scenario
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Rename Scenario Dialog */}
      <ModalDialog
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Scenario"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!renameTarget || !renameValue.trim()) return;
            setRenaming(true);
            const res = await renameScenario(renameTarget.id, renameValue.trim());
            setRenaming(false);
            setRenameTarget(null);
            pushToast({
              type: res.ok ? "success" : "error",
              title: res.ok ? "Scenario renamed" : "Rename failed",
              description: res.error,
            });
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="rename-sc-input" className="block text-xs font-semibold text-[#101827]">
              New scenario name
            </label>
            <input
              id="rename-sc-input"
              type="text"
              required
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={renaming}>
              Save Name
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          const res = await deleteScenario(deleteTarget.id);
          setDeleting(false);
          setDeleteTarget(null);
          pushToast({
            type: res.ok ? "success" : "error",
            title: res.ok ? "Scenario deleted" : "Delete failed",
            description: res.error,
          });
        }}
        title="Delete scenario?"
        message={`Remove "${deleteTarget?.name}" from saved scenarios?`}
        loading={deleting}
      />
    </div>
  );
}
