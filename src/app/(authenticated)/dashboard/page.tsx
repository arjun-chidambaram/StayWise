"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  DatabaseZap,
  HeartHandshake,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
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
import { EmptyState } from "@/components/ui/empty-state";
import { InfoTooltip } from "@/components/ui/tooltip";
import { ChartContainer } from "@/components/charts/chart-container";
import { RelativeDate } from "@/components/ui/relative-date";
import { useToast } from "@/components/ui/toast";
import {
  analyzeCustomer,
  calculateGlobalBrandScore,
  DEFAULT_PREFERENCE_WEIGHTS,
} from "@/lib/analytics/engine";
import { getTimeGreeting, roundTo } from "@/lib/utils";

const RISK_COLORS = {
  low: "#15803D",
  medium: "#D69A45",
  high: "#B91C1C",
};

export default function DashboardPage() {
  const { dataset, loading, error, refresh, loadDemoData } = useWorkspace();
  const { pushToast } = useToast();
  const [dateRange, setDateRange] = React.useState<"30d" | "90d" | "all">("all");
  const [loadingDemo, setLoadingDemo] = React.useState(false);
  const [referenceNow, setReferenceNow] = React.useState<number | null>(null);
  const [greeting, setGreeting] = React.useState("Welcome");

  React.useEffect(() => {
    const id = requestAnimationFrame(() => {
      setReferenceNow(Date.now());
      setGreeting(getTimeGreeting());
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const customers = React.useMemo(() => dataset?.customers ?? [], [dataset?.customers]);
  const brands = React.useMemo(() => dataset?.brands ?? [], [dataset?.brands]);
  const analyses = React.useMemo(() => dataset?.analyses ?? [], [dataset?.analyses]);
  const activityLogs = dataset?.activityLogs ?? [];
  const weights = dataset?.business.default_weights || DEFAULT_PREFERENCE_WEIGHTS;

  // Filter customers by selected purchase date range if applicable
  const filteredCustomers = React.useMemo(() => {
    if (dateRange === "all" || referenceNow === null) return customers;
    const days = dateRange === "30d" ? 30 : 90;
    const cutoff = referenceNow - days * 24 * 60 * 60 * 1000;
    return customers.filter((c) => {
      if (!c.last_purchase_date) return true;
      return new Date(c.last_purchase_date).getTime() >= cutoff;
    });
  }, [customers, dateRange, referenceNow]);

  const evaluatedResults = React.useMemo(() => {
    if (filteredCustomers.length === 0 || brands.length === 0 || referenceNow === null) {
      return [];
    }
    const refDate = new Date(referenceNow);
    return filteredCustomers.map((c) => analyzeCustomer(c, brands, weights, refDate));
  }, [filteredCustomers, brands, weights, referenceNow]);

  const highRiskCount = evaluatedResults.filter((r) => r.risk_category === "high").length;
  const retentionRate =
    evaluatedResults.length > 0
      ? roundTo(((evaluatedResults.length - highRiskCount) / evaluatedResults.length) * 100, 1)
      : null;

  const hasRealTrendHistory = analyses.length >= 2;
  const retentionTrendData = React.useMemo(() => {
    if (!dataset) return [];
    if (hasRealTrendHistory) {
      return [...analyses]
        .slice(0, 6)
        .reverse()
        .map((a, idx) => {
          const resForRun = dataset.analysisResults.filter((r) => r.analysis_id === a.id);
          const highInRun = resForRun.filter((r) => r.risk_category === "high").length;
          const rate =
            resForRun.length > 0
              ? roundTo(((resForRun.length - highInRun) / resForRun.length) * 100, 1)
              : retentionRate ?? 0;
          return {
            period: new Date(a.created_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            }),
            retention: rate,
            label: a.title,
            key: idx,
          };
        });
    }

    if (retentionRate === null) return [];
    const base = retentionRate;
    return [
      { period: "M-4 (Est.)", retention: roundTo(Math.min(100, base + 4.2), 1) },
      { period: "M-3 (Est.)", retention: roundTo(Math.min(100, base + 2.8), 1) },
      { period: "M-2 (Est.)", retention: roundTo(Math.min(100, base + 1.5), 1) },
      { period: "M-1 (Est.)", retention: roundTo(Math.min(100, base + 0.6), 1) },
      { period: "Current", retention: base },
    ];
  }, [analyses, dataset, hasRealTrendHistory, retentionRate]);

  if (loading) return <WorkspaceLoadingSkeleton />;
  if (error || !dataset) {
    return (
      <WorkspaceErrorState
        error={error || "Workspace unavailable"}
        onRetry={refresh}
      />
    );
  }

  const { profile } = dataset;

  const totalCustomers = filteredCustomers.length;
  const mediumRiskCount = evaluatedResults.filter((r) => r.risk_category === "medium").length;
  const lowRiskCount = evaluatedResults.filter((r) => r.risk_category === "low").length;
  const atRiskCount = highRiskCount + mediumRiskCount;

  const satisfactionVals = filteredCustomers
    .map((c) => c.satisfaction_score)
    .filter((v): v is number => v !== null && v !== undefined);
  const avgSatisfaction =
    satisfactionVals.length > 0
      ? roundTo(satisfactionVals.reduce((a, b) => a + b, 0) / satisfactionVals.length, 1)
      : null;

  const competitorsTracked = brands.filter((b) => !b.is_own_brand).length;
  const analysesCompleted = analyses.length;

  // Risk distribution donut data
  const riskChartData = [
    { name: "Low Risk", value: lowRiskCount, color: RISK_COLORS.low },
    { name: "Medium Risk", value: mediumRiskCount, color: RISK_COLORS.medium },
    { name: "High Risk", value: highRiskCount, color: RISK_COLORS.high },
  ].filter((d) => d.value > 0);

  // Competitor performance bar data
  const brandChartData = brands
    .map((b) => ({
      name: b.name.length > 16 ? `${b.name.slice(0, 15)}…` : b.name,
      fullName: b.name,
      weightedScore: calculateGlobalBrandScore(b, weights),
      delivery: b.delivery_score,
      price: b.price_score,
      isOwn: b.is_own_brand,
    }))
    .sort((a, b) => b.weightedScore - a.weightedScore);

  // Customer preference overview averages
  const avgPref = (field: keyof (typeof customers)[number]) => {
    const vals = filteredCustomers
      .map((c) => c[field] as number | null)
      .filter((v): v is number => v !== null && v !== undefined);
    return vals.length > 0
      ? roundTo(vals.reduce((a, b) => a + b, 0) / vals.length, 1)
      : 0;
  };

  const preferenceChartData =
    filteredCustomers.length > 0
      ? [
          { factor: "Price", importance: avgPref("price_sensitivity") },
          { factor: "Delivery", importance: avgPref("delivery_importance") },
          { factor: "Availability", importance: avgPref("availability_importance") },
          { factor: "Service", importance: avgPref("service_importance") },
          { factor: "Quality", importance: avgPref("quality_importance") },
        ]
      : [];

  // Grounded AI Business Insight
  const latestAnalysisNarrative = analyses[0]?.ai_narrative?.executiveSummary;
  const topDriver = [...preferenceChartData].sort((a, b) => b.importance - a.importance)[0];
  const ownBrand = brands.find((b) => b.is_own_brand);
  const topCompetitor = brands.find((b) => !b.is_own_brand);
  const isDemoData =
    customers.some((c) => c.is_demo) || brands.some((b) => b.is_demo);

  const groundedInsight = latestAnalysisNarrative
    ? latestAnalysisNarrative
    : totalCustomers > 0 && brands.length > 0 && topDriver
      ? `Customers in your current view place their highest average priority on ${topDriver.factor} (${topDriver.importance}/100). ${
          ownBrand && topCompetitor
            ? `Evaluate how ${ownBrand.name} benchmarks against ${topCompetitor.name} on ${topDriver.factor.toLowerCase()} before applying broad discounts.`
            : "Run an AI Shopping-Agent simulation to see how competitors rank on these preferences."
        }`
      : "Add customers and competitor brands (or load the synthetic demonstration dataset) to generate data-grounded retention insights.";

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    const res = await loadDemoData();
    setLoadingDemo(false);
    pushToast({
      type: res.ok ? "success" : "info",
      title: res.ok ? "Demonstration data loaded" : "Demo data notice",
      description: res.message,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting}, ${profile.full_name || "Executive"}`}
        subtitle="Here is your customer retention overview."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="dashboard-date-range" className="visually-hidden">
              Filter by customer recency window
            </label>
            <select
              id="dashboard-date-range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as "30d" | "90d" | "all")}
              className="h-10 rounded-lg border border-[#D8E0E8] bg-white px-3 text-sm text-[#101827]"
            >
              <option value="all">All records</option>
              <option value="90d">Active last 90 days</option>
              <option value="30d">Active last 30 days</option>
            </select>

            {customers.length === 0 && (
              <Button variant="teal" onClick={handleLoadDemo} loading={loadingDemo}>
                <DatabaseZap className="h-4 w-4" aria-hidden="true" />
                Load Demonstration Data
              </Button>
            )}

            <Link
              href="/analysis"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#40536A] px-4 text-sm font-medium text-white hover:bg-[#26364A]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Run AI Simulation
            </Link>
          </div>
        }
      />

      {/* Empty Workspace Callout */}
      {customers.length === 0 && brands.length === 0 ? (
        <EmptyState
          icon={DatabaseZap}
          title="Your STAYWISE workspace is ready"
          description="Load the 15 synthetic demonstration customers and 4 fictional brands in one click, or enter your own customer and competitor data."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="teal" onClick={handleLoadDemo} loading={loadingDemo}>
                <DatabaseZap className="h-4 w-4" aria-hidden="true" />
                Load Synthetic Demo Data
              </Button>
              <Link
                href="/data-input"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D8E0E8] bg-white px-4 text-sm font-medium text-[#101827] hover:bg-[#FAFBFC]"
              >
                Guided Data Input
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          }
        />
      ) : (
        <>
          {/* AI Business Insight Card */}
          <Card className="border-l-4 border-l-[#168C83]">
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F0FDFA] text-[#168C83]">
                  <Lightbulb className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-[#101827]">
                      Retention Intelligence Insight
                    </h2>
                    <span className="rounded-full bg-[#F0FDFA] px-2 py-0.5 text-[11px] font-medium text-[#168C83]">
                      {analyses[0]?.ai_status === "gemini"
                        ? "Gemini Grounded"
                        : "Data-Derived"}
                    </span>
                    {isDemoData && (
                      <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-medium text-[#B45309]">
                        Uses Synthetic Demo Data
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-[#40536A]">
                    {groundedInsight}
                  </p>
                </div>
              </div>
              <Link
                href="/retention-lab"
                className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#168C83] hover:underline"
              >
                Test in Retention Lab
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>

          {/* 6 Executive KPI Cards */}
          <section aria-label="Key performance indicators" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardContent className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-[#64748B]">Total Customers</p>
                  <p className="mt-1.5 text-2xl font-bold text-[#101827]">
                    {totalCustomers}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {isDemoData
                      ? "Includes synthetic demonstration profiles"
                      : "Active profiled customer records"}
                  </p>
                </div>
                <span className="rounded-lg bg-[#E9EEF3] p-2.5 text-[#26364A]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-medium text-[#64748B]">
                      At-Risk Customers
                    </p>
                    <InfoTooltip
                      label="At-risk customers definition"
                      content="Count of evaluated customers in the Medium (35–64) or High (65–100) heuristic switching-risk tiers."
                    />
                  </div>
                  <p className="mt-1.5 text-2xl font-bold text-[#101827]">
                    {brands.length > 0 ? atRiskCount : "—"}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {brands.length > 0
                      ? `${highRiskCount} high risk · ${mediumRiskCount} medium risk`
                      : "Add brands to compute risk tiers"}
                  </p>
                </div>
                <span className="rounded-lg bg-[#FEF3C7] p-2.5 text-[#B45309]">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-medium text-[#64748B]">
                      Non-High-Risk Customer Share
                    </p>
                    <InfoTooltip
                      label="Non-High-Risk Customer Share explanation"
                      content="Current share of evaluated customers scoring below High switching risk (0–64). This is a point-in-time heuristic indicator, not an observed historical retention rate."
                    />
                  </div>
                  <p className="mt-1.5 text-2xl font-bold text-[#101827]">
                    {retentionRate !== null ? `${retentionRate}%` : "—"}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Heuristic non-high-risk share (not historical churn)
                  </p>
                </div>
                <span className="rounded-lg bg-[#F0FDFA] p-2.5 text-[#168C83]">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-[#64748B]">
                    Average Customer Satisfaction
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-[#101827]">
                    {avgSatisfaction !== null ? `${avgSatisfaction}/100` : "—"}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Across {satisfactionVals.length} scored profiles
                  </p>
                </div>
                <span className="rounded-lg bg-[#EEF2FF] p-2.5 text-[#6575B8]">
                  <HeartHandshake className="h-5 w-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-[#64748B]">
                    Competitors Tracked
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-[#101827]">
                    {competitorsTracked}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {brands.length} total brands benchmarked
                  </p>
                </div>
                <span className="rounded-lg bg-[#E9EEF3] p-2.5 text-[#40536A]">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-[#64748B]">
                    Analyses Completed
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-[#101827]">
                    {analysesCompleted}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Saved simulation &amp; scoring runs
                  </p>
                </div>
                <span className="rounded-lg bg-[#F0FDFA] p-2.5 text-[#168C83]">
                  <TrendingUp className="h-5 w-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </section>

          {/* Charts Row 1: Retention Trend + Switching Risk Distribution */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle>Non-High-Risk Customer Trend</CardTitle>
                    <CardDescription>
                      {hasRealTrendHistory
                        ? "Non-high-risk share (0–64 heuristic score) across saved analyses"
                        : "Illustrative baseline trajectory anchored to current heuristic share (not historical churn)"}
                    </CardDescription>
                  </div>
                  {!hasRealTrendHistory && (
                    <span className="rounded-full bg-[#E9EEF3] px-2.5 py-0.5 text-[11px] font-medium text-[#40536A]">
                      Illustrative Baseline
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {retentionTrendData.length > 0 ? (
                  <ChartContainer
                    label="Customer Retention Trend Line Chart"
                    summary={
                      hasRealTrendHistory
                        ? `Displays retention percentage across ${retentionTrendData.length} historical analysis runs.`
                        : `Only one baseline snapshot exists; prior months show illustrative reference values leading to current ${retentionRate}%.`
                    }
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={retentionTrendData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="period" tick={{ fontSize: 12, fill: "#64748B" }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#64748B" }} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="retention"
                          name="Non-High-Risk %"
                          stroke="#168C83"
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: "#26364A" }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                ) : (
                  <p className="py-16 text-center text-xs text-[#64748B]">
                    Add customers and brands to compute retention trends.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Switching Risk Distribution</CardTitle>
                <CardDescription>
                  Heuristic risk tiers: Low (0–34), Medium (35–64), High (65–100)
                </CardDescription>
              </CardHeader>
              <CardContent>
                {riskChartData.length > 0 ? (
                  <ChartContainer
                    label="Switching Risk Distribution Donut Chart"
                    summary={`Low Risk: ${lowRiskCount}, Medium Risk: ${mediumRiskCount}, High Risk: ${highRiskCount} customers.`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={riskChartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={58}
                          outerRadius={90}
                          paddingAngle={3}
                        >
                          {riskChartData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                ) : (
                  <p className="py-16 text-center text-xs text-[#64748B]">
                    Add both customers and brands to calculate switching risk.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 2: Competitor Performance + Customer Preference Overview */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Competitor Performance</CardTitle>
                <CardDescription>
                  Weighted brand score (0–100) using workspace preference weights
                </CardDescription>
              </CardHeader>
              <CardContent>
                {brandChartData.length > 0 ? (
                  <ChartContainer
                    label="Competitor Performance Bar Chart"
                    summary={`Compares ${brandChartData.length} brands by weighted score under current weights.`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={brandChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748B" }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#64748B" }} />
                        <Tooltip />
                        <Bar dataKey="weightedScore" name="Weighted Score" radius={[6, 6, 0, 0]}>
                          {brandChartData.map((entry) => (
                            <Cell
                              key={entry.fullName}
                              fill={entry.isOwn ? "#168C83" : "#40536A"}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                ) : (
                  <p className="py-16 text-center text-xs text-[#64748B]">
                    Add competitor brands to benchmark scores.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Customer Preference Overview</CardTitle>
                <CardDescription>
                  Average stated importance (0–100) across Price, Delivery, Availability, Service, and Quality
                </CardDescription>
              </CardHeader>
              <CardContent>
                {preferenceChartData.length > 0 ? (
                  <ChartContainer
                    label="Customer Preference Importance Bar Chart"
                    summary={preferenceChartData
                      .map((d) => `${d.factor}: ${d.importance}`)
                      .join(", ")}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={preferenceChartData} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12, fill: "#64748B" }} />
                        <YAxis
                          type="category"
                          dataKey="factor"
                          width={88}
                          tick={{ fontSize: 12, fill: "#101827" }}
                        />
                        <Tooltip />
                        <Bar
                          dataKey="importance"
                          name="Avg Importance"
                          fill="#6575B8"
                          radius={[0, 6, 6, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                ) : (
                  <p className="py-16 text-center text-xs text-[#64748B]">
                    No customer preference profiles recorded yet.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Activity Feed */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Recent Workspace Activity</CardTitle>
                  <CardDescription>
                    Customer updates, analyses, Retention Lab simulations, and reports
                  </CardDescription>
                </div>
                <Activity className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
              </div>
            </CardHeader>
            <CardContent>
              {activityLogs.length > 0 ? (
                <ul className="divide-y divide-[#EDF1F5]">
                  {activityLogs.slice(0, 8).map((log) => (
                    <li
                      key={log.id}
                      className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="text-sm text-[#101827]">{log.summary}</span>
                      <span className="text-xs text-[#64748B]">
                        <RelativeDate date={log.created_at} />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-xs text-[#64748B]">
                  Activity logs appear here as you manage data and run simulations.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
