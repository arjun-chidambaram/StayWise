"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Info,
  Mail,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import { ChartContainer } from "@/components/charts/chart-container";
import { useToast } from "@/components/ui/toast";
import {
  analyzeCustomer,
  DEFAULT_PREFERENCE_WEIGHTS,
  generateDeterministicRecommendations,
} from "@/lib/analytics/engine";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { dataset, loading, error, refresh, runAnalysis } = useWorkspace();
  const { pushToast } = useToast();
  const [runningSim, setRunningSim] = React.useState(false);

  const customer = dataset?.customers.find((c) => c.id === params.id) || null;
  const brands = React.useMemo(() => dataset?.brands ?? [], [dataset?.brands]);
  const weights = dataset?.business.default_weights || DEFAULT_PREFERENCE_WEIGHTS;

  const [referenceNow, setReferenceNow] = React.useState<number | null>(null);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => setReferenceNow(Date.now()));
    return () => cancelAnimationFrame(id);
  }, []);

  const evaluation = React.useMemo(() => {
    if (!customer || brands.length === 0 || referenceNow === null) return null;
    return analyzeCustomer(customer, brands, weights, new Date(referenceNow));
  }, [customer, brands, weights, referenceNow]);

  const recs = React.useMemo(() => {
    if (!dataset || !customer || !evaluation) return [];
    return generateDeterministicRecommendations(
      dataset.business.id,
      null,
      [customer],
      brands,
      [evaluation],
      customer.is_demo
    );
  }, [dataset, customer, brands, evaluation]);

  if (loading) return <WorkspaceLoadingSkeleton />;
  if (error || !dataset) {
    return (
      <WorkspaceErrorState
        error={error || "Workspace unavailable"}
        onRetry={refresh}
      />
    );
  }

  if (!customer) {
    return (
      <div className="space-y-4">
        <Link
          href="/customers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#40536A] hover:text-[#101827]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Customers
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <h1 className="text-lg font-semibold text-[#101827]">Customer not found</h1>
            <p className="mt-1 text-sm text-[#64748B]">
              This customer record does not exist or belongs to another workspace.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const prefData = [
    { name: "Price Sens.", value: customer.price_sensitivity ?? 50, recorded: customer.price_sensitivity !== null },
    { name: "Delivery", value: customer.delivery_importance ?? 50, recorded: customer.delivery_importance !== null },
    { name: "Availability", value: customer.availability_importance ?? 50, recorded: customer.availability_importance !== null },
    { name: "Service", value: customer.service_importance ?? 50, recorded: customer.service_importance !== null },
    { name: "Quality", value: customer.quality_importance ?? 50, recorded: customer.quality_importance !== null },
  ];

  const handleRunAgentSimulation = async () => {
    if (brands.length === 0) {
      pushToast({
        type: "error",
        title: "Add brands first",
        description: "At least one competitor or baseline brand is needed to run simulation.",
      });
      return;
    }
    setRunningSim(true);
    const res = await runAnalysis({
      title: `Agent Simulation: ${customer.name}`,
      customerId: customer.id,
      brandIds: brands.map((b) => b.id),
      weights,
      includeAiNarrative: true,
    });
    setRunningSim(false);
    if (!res.ok || !res.analysis) {
      pushToast({
        type: "error",
        title: "Simulation failed",
        description: res.error || "Unable to complete analysis.",
      });
      return;
    }
    pushToast({
      type: "success",
      title: "Simulation saved",
      description: res.notice || "AI shopping-agent simulation complete.",
    });
    router.push(`/analysis/${res.analysis.id}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/customers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#40536A] hover:text-[#101827]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Customers
        </Link>
      </div>

      <PageHeader
        title={customer.name}
        subtitle={`${customer.segment} · Preferred Brand: ${customer.preferred_brand || "Unspecified"}`}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {evaluation && (
              <RiskBadge
                category={evaluation.risk_category}
                score={evaluation.switching_risk_score}
                showScore
              />
            )}
            <Button
              variant="teal"
              onClick={handleRunAgentSimulation}
              loading={runningSim}
              disabled={brands.length === 0}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Run AI Agent Simulation
            </Button>
          </div>
        }
      />

      {customer.is_demo && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/60 px-4 py-2.5 text-xs text-[#92400E]">
          <strong>Synthetic Demonstration Record:</strong> This profile is part of the
          sample dataset for evaluating STAYWISE workflows.
        </div>
      )}

      {/* Top Info Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent>
            <p className="text-xs font-medium text-[#64748B]">Satisfaction Score</p>
            <p className="mt-1 text-2xl font-bold text-[#101827]">
              {customer.satisfaction_score !== null ? `${customer.satisfaction_score}/100` : "—"}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Loyalty: {customer.loyalty_indicator !== null ? `${customer.loyalty_indicator}/100` : "—"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <p className="text-xs font-medium text-[#64748B]">Purchase Activity</p>
            <p className="mt-1 text-2xl font-bold text-[#101827]">
              {customer.purchase_frequency !== null ? `${customer.purchase_frequency}/yr` : "—"}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Avg spend: {formatCurrency(customer.average_spending)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <p className="text-xs font-medium text-[#64748B]">Last Purchase</p>
            <p className="mt-1 text-2xl font-bold text-[#101827]">
              {formatDate(customer.last_purchase_date)}
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs text-[#64748B]">
              <Mail className="h-3 w-3" aria-hidden="true" />
              {customer.email || "No email"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <p className="text-xs font-medium text-[#64748B]">Data Completeness Confidence</p>
            <p className="mt-1 text-2xl font-bold text-[#101827]">
              {evaluation ? `${evaluation.confidence_score}%` : "—"}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {evaluation
                ? `${evaluation.confidence_details.availableFields.length}/10 profile fields recorded`
                : "Add brands to score"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Preference Chart + Switching Risk Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Preference Profile</CardTitle>
            <CardDescription>
              Customer priority ratings (0–100; unrecorded fields default neutrally to 50)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              label="Customer preference dimensions bar chart"
              summary={prefData.map((d) => `${d.name}: ${d.value}`).join(", ")}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={prefData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="name" width={88} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" name="Importance" fill="#40536A" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Switching-Risk Indicator Explanation</CardTitle>
            <CardDescription>
              Transparent heuristic breakdown (decision support, not ML churn probability)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {evaluation ? (
              <>
                <div className="rounded-lg border border-[#D8E0E8] bg-[#FAFBFC] p-3.5 text-sm text-[#101827]">
                  {evaluation.risk_explanation}
                </div>

                <div className="space-y-2.5">
                  {evaluation.risk_breakdown.map((item) => (
                    <div key={item.factor} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#101827]">{item.factor}</span>
                        <span className="font-mono text-[#40536A]">
                          {item.points} / {item.maxPoints} pts
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#E9EEF3]">
                        <div
                          className="h-full rounded-full bg-[#40536A]"
                          style={{
                            width: `${Math.min(100, (item.points / item.maxPoints) * 100)}%`,
                          }}
                        />
                      </div>
                      <p className="text-[11px] text-[#64748B]">{item.detail}</p>
                    </div>
                  ))}
                </div>

                <div className="flex items-start gap-2 rounded-lg bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#40536A]" aria-hidden="true" />
                  <span>{evaluation.confidence_details.limitationsNote}</span>
                </div>
              </>
            ) : (
              <p className="py-10 text-center text-xs text-[#64748B]">
                Add competitor brands to evaluate switching risk for this customer.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Brand Affinity Ranking Table */}
      {evaluation && (
        <Card>
          <CardHeader>
            <CardTitle>Brand Affinity &amp; Shopping-Agent Ranking</CardTitle>
            <CardDescription>{evaluation.agent_explanation}</CardDescription>
          </CardHeader>
          <CardContent>
            <div tabIndex={0} role="region" aria-label="Brand affinity ranking table" className="table-scroll-region">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-[#D8E0E8] bg-[#FAFBFC] text-xs font-semibold uppercase text-[#40536A]">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">Rank</th>
                    <th scope="col" className="px-4 py-2.5">Brand</th>
                    <th scope="col" className="px-4 py-2.5">Customer Match</th>
                    <th scope="col" className="px-4 py-2.5">Global Weighted</th>
                    <th scope="col" className="px-4 py-2.5">Reputation</th>
                    <th scope="col" className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1F5]">
                  {evaluation.brand_rankings.map((br) => (
                    <tr key={br.brandId}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#101827]">
                        #{br.rank}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#101827]">
                        {br.brandName}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#168C83]">
                        {br.customerMatchScore.toFixed(1)} / 100
                      </td>
                      <td className="px-4 py-2.5 text-[#40536A]">
                        {br.globalWeightedScore.toFixed(1)} / 100
                      </td>
                      <td className="px-4 py-2.5 text-[#64748B]">{br.reputationScore}</td>
                      <td className="px-4 py-2.5 text-xs">
                        {br.isPreferredBrand && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E9EEF3] px-2 py-0.5 font-medium text-[#26364A]">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Preferred
                          </span>
                        )}
                        {br.rank === 1 && !br.isPreferredBrand && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 font-medium text-[#B45309]">
                            <TrendingUp className="h-3 w-3" aria-hidden="true" />
                            Top Alternative
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      {recs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Tailored Retention Recommendations</CardTitle>
            <CardDescription>
              Data-derived next actions based on this customer&apos;s competitive gaps
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {recs.map((rec, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#168C83]">
                    {rec.impact_category}
                  </span>
                  <span className="rounded-full bg-white border border-[#D8E0E8] px-2 py-0.5 text-[11px] font-semibold uppercase text-[#40536A]">
                    {rec.priority} priority
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#101827]">{rec.title}</h3>
                <p className="text-xs text-[#40536A]">{rec.reason}</p>
                <p className="text-xs text-[#101827]">
                  <strong>Action:</strong> {rec.suggested_action}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {customer.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Account Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-[#40536A]">{customer.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
