"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, FlaskConical, Info } from "lucide-react";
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
import { RiskBadge } from "@/components/ui/risk-badge";
import { formatDate } from "@/lib/utils";

export default function AnalysisDetailPage() {
  const params = useParams<{ id: string }>();
  const { dataset, loading, error, refresh } = useWorkspace();

  if (loading) return <WorkspaceLoadingSkeleton />;
  if (error || !dataset) {
    return (
      <WorkspaceErrorState
        error={error || "Workspace unavailable"}
        onRetry={refresh}
      />
    );
  }

  const analysis = dataset.analyses.find((a) => a.id === params.id) || null;
  if (!analysis) {
    return (
      <div className="space-y-4">
        <Link
          href="/analysis"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#40536A]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to AI Analysis
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <h1 className="text-lg font-semibold text-[#101827]">Analysis not found</h1>
            <p className="mt-1 text-sm text-[#64748B]">
              This analysis run does not exist or belongs to another workspace.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const results = dataset.analysisResults.filter((r) => r.analysis_id === analysis.id);
  const recs = dataset.recommendations.filter((r) => r.analysis_id === analysis.id);

  return (
    <div className="space-y-6">
      <Link
        href="/analysis"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#40536A] hover:text-[#101827]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to AI Analysis
      </Link>

      <PageHeader
        title={analysis.title}
        subtitle={`Created ${formatDate(analysis.created_at)} · Weights: Price ${analysis.weights.price}% / Delivery ${analysis.weights.delivery}% / Availability ${analysis.weights.availability}% / Service ${analysis.weights.service}% / Quality ${analysis.weights.quality}%`}
        actions={
          <Link
            href="/retention-lab"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#168C83] px-4 text-sm font-medium text-white hover:bg-[#12736C]"
          >
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            Simulate Fixes in Retention Lab
          </Link>
        }
      />

      {analysis.ai_narrative && (
        <Card className="border-l-4 border-l-[#168C83]">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Executive Narrative &amp; Implications</CardTitle>
              <span className="rounded-full bg-[#F0FDFA] px-2.5 py-0.5 text-xs font-semibold text-[#168C83]">
                {analysis.ai_status === "gemini"
                  ? "Gemini AI Output"
                  : "Deterministic Fallback Narrative"}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-[#40536A]">
            <p className="text-[#101827] leading-relaxed">
              {analysis.ai_narrative.executiveSummary}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase text-[#26364A]">
                  Switching Reasons
                </h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs">
                  {analysis.ai_narrative.switchingReasons.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase text-[#26364A]">
                  Strategic Recommendations
                </h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs">
                  {analysis.ai_narrative.retentionRecommendations.map((r, idx) => (
                    <li key={idx}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-[#FAFBFC] p-3 text-xs text-[#64748B]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{analysis.ai_narrative.agentVisibilityNote}</span>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Evaluated Customer Results ({results.length})</CardTitle>
          <CardDescription>
            Deterministic brand rankings and explainable switching-risk indicators
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {results.map((r) => (
            <div
              key={r.customer_id}
              className="rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link
                    href={`/customers/${r.customer_id}`}
                    className="text-sm font-semibold text-[#101827] hover:text-[#168C83] hover:underline"
                  >
                    {r.customer_name}
                  </Link>
                  <p className="text-xs text-[#64748B]">
                    {r.customer_segment} · Confidence: {r.confidence_score}%
                  </p>
                </div>
                <RiskBadge
                  category={r.risk_category}
                  score={r.switching_risk_score}
                  showScore
                />
              </div>

              <p className="text-xs text-[#101827]">{r.agent_explanation}</p>
              <p className="text-xs text-[#40536A]">{r.risk_explanation}</p>

              <div className="flex flex-wrap gap-2 pt-1">
                {r.brand_rankings.map((br) => (
                  <span
                    key={br.brandId}
                    className={`rounded-lg border px-2.5 py-1 text-xs ${
                      br.rank === 1
                        ? "border-[#168C83] bg-white font-semibold text-[#101827]"
                        : "border-[#D8E0E8] bg-white text-[#64748B]"
                    }`}
                  >
                    #{br.rank} {br.brandName}: {br.customerMatchScore.toFixed(1)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {recs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Data-Derived Retention Recommendations</CardTitle>
            <CardDescription>
              Deterministic action items generated from stored score gaps (distinct from AI narrative)
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {recs.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-[#D8E0E8] bg-white p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#168C83]">
                    {rec.impact_category}
                  </span>
                  <span className="uppercase font-semibold text-[#40536A]">
                    {rec.priority} priority
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#101827]">{rec.title}</h3>
                <p className="text-xs text-[#40536A]">{rec.reason}</p>
                <p className="text-xs text-[#101827]">
                  <strong>Suggested action:</strong> {rec.suggested_action}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
