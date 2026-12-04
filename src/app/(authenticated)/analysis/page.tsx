"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  CheckCircle2,
  History,
  Info,
  Scale,
  Sparkles,
  Trash2,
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
import { RiskBadge } from "@/components/ui/risk-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/dialog";
import { InfoTooltip } from "@/components/ui/tooltip";
import { RelativeDate } from "@/components/ui/relative-date";
import { useToast } from "@/components/ui/toast";
import {
  analyzeCustomer,
  DEFAULT_PREFERENCE_WEIGHTS,
  SWITCHING_RISK_FORMULA_DOC,
} from "@/lib/analytics/engine";
import type { Analysis, PreferenceWeights } from "@/types/staywise";

export default function AIAnalysisPage() {
  const { dataset, loading, error, refresh, runAnalysis, deleteAnalysis } =
    useWorkspace();
  const { pushToast } = useToast();

  const [selectedCustomerId, setSelectedCustomerId] = React.useState<string>("all");
  const [brandIdsOverride, setBrandIdsOverride] = React.useState<string[] | null>(null);
  const [weightsOverride, setWeightsOverride] = React.useState<PreferenceWeights | null>(null);
  const [includeAi, setIncludeAi] = React.useState(true);
  const [running, setRunning] = React.useState(false);
  const [activeAnalysisIdOverride, setActiveAnalysisIdOverride] = React.useState<string | null>(null);
  const [lastNotice, setLastNotice] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Analysis | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const customers = React.useMemo(() => dataset?.customers ?? [], [dataset?.customers]);
  const brands = React.useMemo(() => dataset?.brands ?? [], [dataset?.brands]);
  const analyses = React.useMemo(() => dataset?.analyses ?? [], [dataset?.analyses]);

  const selectedBrandIds = React.useMemo(() => {
    if (brandIdsOverride !== null) {
      return brandIdsOverride.filter((id) => brands.some((b) => b.id === id));
    }
    return brands.map((b) => b.id);
  }, [brandIdsOverride, brands]);

  const weights =
    weightsOverride ?? dataset?.business.default_weights ?? DEFAULT_PREFERENCE_WEIGHTS;
  const activeAnalysisId =
    activeAnalysisIdOverride && analyses.some((a) => a.id === activeAnalysisIdOverride)
      ? activeAnalysisIdOverride
      : (analyses[0]?.id ?? null);

  // Live deterministic preview for the selected customer before or alongside saved run
  const selectedCustomerObj =
    selectedCustomerId !== "all"
      ? customers.find((c) => c.id === selectedCustomerId) || null
      : null;

  const selectedBrandsList = React.useMemo(
    () => brands.filter((b) => selectedBrandIds.includes(b.id)),
    [brands, selectedBrandIds]
  );

  const [referenceNow, setReferenceNow] = React.useState<number | null>(null);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => setReferenceNow(Date.now()));
    return () => cancelAnimationFrame(id);
  }, []);

  const livePreviewResult = React.useMemo(() => {
    if (!selectedCustomerObj || selectedBrandsList.length === 0 || referenceNow === null) {
      return null;
    }
    return analyzeCustomer(
      selectedCustomerObj,
      selectedBrandsList,
      weights,
      new Date(referenceNow)
    );
  }, [selectedCustomerObj, selectedBrandsList, weights, referenceNow]);

  if (loading) return <WorkspaceLoadingSkeleton />;
  if (error || !dataset) {
    return (
      <WorkspaceErrorState
        error={error || "Workspace unavailable"}
        onRetry={refresh}
      />
    );
  }

  const weightSum =
    weights.price +
    weights.delivery +
    weights.availability +
    weights.service +
    weights.quality;
  const isSumValid = Math.abs(weightSum - 100) <= 0.5;

  const handleToggleBrand = (id: string) => {
    const next = selectedBrandIds.includes(id)
      ? selectedBrandIds.filter((x) => x !== id)
      : [...selectedBrandIds, id];
    setBrandIdsOverride(next);
  };

  const handleNormalize = () => {
    if (weightSum <= 0) {
      setWeightsOverride({ ...DEFAULT_PREFERENCE_WEIGHTS });
      return;
    }
    const f = 100 / weightSum;
    const p = Math.round(weights.price * f);
    const d = Math.round(weights.delivery * f);
    const a = Math.round(weights.availability * f);
    const s = Math.round(weights.service * f);
    const q = Math.max(0, 100 - (p + d + a + s));
    setWeightsOverride({ price: p, delivery: d, availability: a, service: s, quality: q });
  };

  const handleRunSimulation = async () => {
    if (!isSumValid) {
      pushToast({
        type: "error",
        title: "Invalid preference weights",
        description: "Weights must sum to 100%.",
      });
      return;
    }
    if (selectedBrandIds.length === 0) {
      pushToast({
        type: "error",
        title: "Select brands",
        description: "Choose at least one brand for the shopping-agent simulation.",
      });
      return;
    }

    setRunning(true);
    setLastNotice(null);
    const res = await runAnalysis({
      title:
        selectedCustomerObj
          ? `Agent Simulation: ${selectedCustomerObj.name}`
          : `Portfolio Simulation (${customers.length} customers)`,
      customerId: selectedCustomerId === "all" ? null : selectedCustomerId,
      brandIds: selectedBrandIds,
      weights,
      includeAiNarrative: includeAi,
    });
    setRunning(false);

    if (!res.ok || !res.analysis) {
      pushToast({
        type: "error",
        title: "Simulation failed",
        description: res.error || "Unable to complete simulation.",
      });
      return;
    }

    setActiveAnalysisIdOverride(res.analysis.id);
    if (res.notice) setLastNotice(res.notice);
    pushToast({
      type: "success",
      title: "Shopping-agent simulation completed",
      description:
        res.analysis.ai_status === "gemini"
          ? "Deterministic scores + Gemini narrative saved."
          : "Deterministic scores and fallback explanation saved.",
    });
  };

  const activeAnalysis = analyses.find((a) => a.id === activeAnalysisId) || analyses[0] || null;
  const activeResults = activeAnalysis
    ? dataset.analysisResults.filter((r) => r.analysis_id === activeAnalysis.id)
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Shopping-Agent Simulation &amp; Analysis"
        subtitle="Demonstrate how an AI shopping agent evaluates and ranks competing brands based on customer preference weights."
      />

      {/* Transparency Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#D8E0E8] bg-white p-3.5 text-xs text-[#40536A]">
        <Bot className="mt-0.5 h-4 w-4 shrink-0 text-[#168C83]" aria-hidden="true" />
        <div>
          <strong className="text-[#101827]">Simulation Scope &amp; Integrity:</strong>{" "}
          All numerical brand scores, rankings, and switching-risk indicators (0–100) are
          calculated deterministically. When enabled, Gemini summarizes those verified
          numbers into executive narrative without altering any score. This simulation
          models preference-weighted selection and does not access private third-party
          marketplace ranking algorithms.
        </div>
      </div>

      {customers.length === 0 || brands.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Add customers and brands to run simulations"
          description="Both customer profiles and competitor brands are required before running the AI shopping-agent simulation."
          action={
            <Link
              href="/data-input"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#40536A] px-4 text-sm font-medium text-white hover:bg-[#26364A]"
            >
              Go to Data Input
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      ) : (
        <>
          {/* Simulation Setup Card */}
          <Card>
            <CardHeader>
              <CardTitle>Configure Shopping-Agent Simulation</CardTitle>
              <CardDescription>
                1. Choose customer scope · 2. Select competing brands · 3. Review weights · 4. Run simulation
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="sim-customer"
                    className="block text-xs font-semibold text-[#101827]"
                  >
                    Target Customer
                  </label>
                  <select
                    id="sim-customer"
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="mt-1.5 block h-10 w-full rounded-lg border border-[#D8E0E8] bg-white px-3 text-sm text-[#101827]"
                  >
                    <option value="all">
                      Entire Portfolio ({customers.length} customers)
                    </option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.segment})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#101827]">
                    Competing Brands to Evaluate
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {brands.map((b) => {
                      const checked = selectedBrandIds.includes(b.id);
                      return (
                        <label
                          key={b.id}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                            checked
                              ? "border-[#168C83] bg-[#F0FDFA] text-[#101827]"
                              : "border-[#D8E0E8] bg-white text-[#64748B]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleBrand(b.id)}
                            className="accent-[#168C83]"
                          />
                          <span>{b.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Weight Controls */}
              <div className="rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#101827]">
                    Agent Evaluation Weights (Total: {weightSum}%)
                  </span>
                  {!isSumValid && (
                    <Button variant="secondary" size="sm" onClick={handleNormalize}>
                      <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                      Normalize to 100%
                    </Button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-5">
                  {(
                    [
                      { key: "price", label: "Price (%)" },
                      { key: "delivery", label: "Delivery (%)" },
                      { key: "availability", label: "Availability (%)" },
                      { key: "service", label: "Service (%)" },
                      { key: "quality", label: "Quality (%)" },
                    ] as const
                  ).map((item) => (
                    <div key={item.key}>
                      <label
                        htmlFor={`sim-w-${item.key}`}
                        className="block text-[11px] font-medium text-[#40536A]"
                      >
                        {item.label}
                      </label>
                      <input
                        id={`sim-w-${item.key}`}
                        type="number"
                        min={0}
                        max={100}
                        value={weights[item.key]}
                        onChange={(e) =>
                          setWeightsOverride({
                            ...weights,
                            [item.key]: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                          })
                        }
                        className="mt-1 block w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-sm text-[#101827]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs font-medium text-[#101827]">
                  <input
                    type="checkbox"
                    checked={includeAi}
                    onChange={(e) => setIncludeAi(e.target.checked)}
                    className="h-4 w-4 accent-[#168C83]"
                  />
                  Include Gemini AI executive summary (deterministic fallback if unavailable)
                </label>

                <Button
                  variant="teal"
                  size="lg"
                  loading={running}
                  disabled={!isSumValid || selectedBrandIds.length === 0}
                  onClick={handleRunSimulation}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Run Shopping-Agent Simulation
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Live Single-Customer Preview if a specific customer is chosen */}
          {livePreviewResult && (
            <Card className="border-l-4 border-l-[#6575B8]">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>
                      Live Preference Preview: {livePreviewResult.customer_name}
                    </CardTitle>
                    <CardDescription>{livePreviewResult.agent_explanation}</CardDescription>
                  </div>
                  <RiskBadge
                    category={livePreviewResult.risk_category}
                    score={livePreviewResult.switching_risk_score}
                    showScore
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-4">
                  {livePreviewResult.brand_rankings.map((br) => (
                    <div
                      key={br.brandId}
                      className={`rounded-xl border p-3.5 ${
                        br.rank === 1
                          ? "border-[#168C83] bg-[#F0FDFA]/50"
                          : "border-[#D8E0E8] bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#40536A]">
                          Rank #{br.rank}
                        </span>
                        {br.isPreferredBrand && (
                          <span className="rounded bg-[#E9EEF3] px-1.5 py-0.5 text-[10px] font-semibold text-[#26364A]">
                            Preferred
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#101827]">
                        {br.brandName}
                      </p>
                      <p className="mt-0.5 text-lg font-bold text-[#168C83]">
                        {br.customerMatchScore.toFixed(1)}
                        <span className="text-xs font-normal text-[#64748B]"> / 100</span>
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {lastNotice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] px-4 py-2.5 text-xs text-[#40536A]"
            >
              <Info className="h-4 w-4 shrink-0 text-[#40536A]" aria-hidden="true" />
              <span>{lastNotice}</span>
            </div>
          )}

          {/* Latest / Selected Saved Analysis Results */}
          {activeAnalysis && (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle>{activeAnalysis.title}</CardTitle>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              activeAnalysis.ai_status === "gemini"
                                ? "bg-[#F0FDFA] text-[#168C83]"
                                : "bg-[#E9EEF3] text-[#40536A]"
                            }`}
                          >
                            {activeAnalysis.ai_status === "gemini"
                              ? "AI Narrative: Gemini"
                              : "AI Narrative: Deterministic Fallback"}
                          </span>
                        </div>
                        <CardDescription>
                          <RelativeDate date={activeAnalysis.created_at} /> · Data
                          Completeness Confidence: {activeAnalysis.overall_confidence ?? 0}%
                        </CardDescription>
                      </div>
                      <Link
                        href={`/analysis/${activeAnalysis.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#168C83] hover:underline"
                      >
                        Full Analysis View
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {activeAnalysis.ai_narrative && (
                      <div className="space-y-4 rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] p-4">
                        <div>
                          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#168C83]">
                            Executive Summary (AI-Interpreted Narrative)
                          </h3>
                          <p className="mt-1 text-sm leading-relaxed text-[#101827]">
                            {activeAnalysis.ai_narrative.executiveSummary}
                          </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <h4 className="text-xs font-semibold text-[#101827]">
                              Key Findings
                            </h4>
                            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#40536A]">
                              {activeAnalysis.ai_narrative.mainFindings.map((f, i) => (
                                <li key={i}>{f}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <h4 className="text-xs font-semibold text-[#101827]">
                              Competitor Advantages
                            </h4>
                            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#40536A]">
                              {activeAnalysis.ai_narrative.competitorAdvantages.map((c, i) => (
                                <li key={i}>{c}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <p className="border-t border-[#E2E8F0] pt-2.5 text-[11px] text-[#64748B]">
                          {activeAnalysis.ai_narrative.agentVisibilityNote}
                        </p>
                      </div>
                    )}

                    {/* Per-customer Simulation Outcomes */}
                    {activeResults.length > 0 && (
                      <div
                        tabIndex={0}
                        role="region"
                        aria-label="Customer ranking results table"
                        className="table-scroll-region"
                      >
                        <table className="w-full border-collapse text-left text-xs">
                          <thead className="border-b border-[#D8E0E8] bg-[#FAFBFC] font-semibold uppercase text-[#40536A]">
                            <tr>
                              <th scope="col" className="px-3 py-2.5">Customer</th>
                              <th scope="col" className="px-3 py-2.5">Preferred</th>
                              <th scope="col" className="px-3 py-2.5">Agent #1 Pick</th>
                              <th scope="col" className="px-3 py-2.5">Score Gap</th>
                              <th scope="col" className="px-3 py-2.5">Risk</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EDF1F5]">
                            {activeResults.map((r) => (
                              <tr key={r.customer_id} className="hover:bg-[#FAFBFC]">
                                <td className="px-3 py-2.5 font-medium text-[#101827]">
                                  <Link
                                    href={`/customers/${r.customer_id}`}
                                    className="hover:text-[#168C83] hover:underline"
                                  >
                                    {r.customer_name}
                                  </Link>
                                </td>
                                <td className="px-3 py-2.5 text-[#40536A]">
                                  {r.preferred_brand_name || "—"}
                                </td>
                                <td className="px-3 py-2.5 font-semibold text-[#168C83]">
                                  {r.best_brand_name}
                                </td>
                                <td className="px-3 py-2.5 font-mono text-[#101827]">
                                  {r.score_difference > 0
                                    ? `+${r.score_difference.toFixed(1)}`
                                    : r.score_difference.toFixed(1)}
                                </td>
                                <td className="px-3 py-2.5">
                                  <RiskBadge
                                    category={r.risk_category}
                                    score={r.switching_risk_score}
                                    showScore
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Right Column: Methodology + Saved Analysis History */}
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Analysis History</CardTitle>
                      <History className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {analyses.map((a) => (
                        <li
                          key={a.id}
                          className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs ${
                            a.id === activeAnalysis.id
                              ? "border-[#168C83] bg-[#F0FDFA]/50"
                              : "border-[#D8E0E8] bg-white"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveAnalysisIdOverride(a.id)}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <p className="truncate font-semibold text-[#101827]">
                              {a.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#64748B]">
                              <RelativeDate date={a.created_at} />
                            </p>
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete analysis ${a.title}`}
                            onClick={() => setDeleteTarget(a)}
                            className="rounded p-1.5 text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-1.5">
                      <CardTitle>Scoring Transparency</CardTitle>
                      <InfoTooltip
                        label="Heuristic formula documentation"
                        content="Thresholds: 0–34 Low, 35–64 Medium, 65–100 High. Missing inputs are excluded from the denominator rather than treated negatively."
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs text-[#40536A]">
                    {SWITCHING_RISK_FORMULA_DOC.map((f) => (
                      <div key={f.factor} className="rounded-lg bg-[#FAFBFC] p-2.5">
                        <div className="flex justify-between font-semibold text-[#101827]">
                          <span>{f.factor}</span>
                          <span className="font-mono">{f.maxPoints} pts</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">{f.description}</p>
                      </div>
                    ))}
                    <div className="flex items-start gap-1.5 pt-1 text-[11px] text-[#64748B]">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#168C83]" aria-hidden="true" />
                      <span>
                        Decision-support heuristic only — not a trained ML churn model.
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {!activeAnalysis && (
            <div className="flex items-center gap-2 rounded-xl border border-[#D8E0E8] bg-white p-4 text-xs text-[#64748B]">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              Click &ldquo;Run Shopping-Agent Simulation&rdquo; above to save and view a full analysis report.
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          const res = await deleteAnalysis(deleteTarget.id);
          setDeleting(false);
          setDeleteTarget(null);
          pushToast({
            type: res.ok ? "success" : "error",
            title: res.ok ? "Analysis deleted" : "Delete failed",
            description: res.error,
          });
        }}
        title="Delete analysis run?"
        message={`Remove "${deleteTarget?.title}" from analysis history?`}
        loading={deleting}
      />
    </div>
  );
}
