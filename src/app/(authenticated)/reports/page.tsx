"use client";

import * as React from "react";
import {
  BookmarkCheck,
  Download,
  FileSpreadsheet,
  Printer,
  Shield,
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
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { buildReportSnapshot } from "@/lib/reports/builder";
import { generateStayWisePdfDocument } from "@/lib/reports/pdf";
import { exportCustomersToCsv } from "@/lib/csv";
import { formatDate } from "@/lib/utils";
import type { Report } from "@/types/staywise";

export default function ReportsPage() {
  const {
    dataset,
    loading,
    error,
    refresh,
    saveReport,
    deleteReport,
  } = useWorkspace();
  const { pushToast } = useToast();

  const [reportTitle, setReportTitle] = React.useState(
    "STAYWISE Executive Retention Report"
  );
  const [selectedAnalysisId, setSelectedAnalysisId] = React.useState<string>("");
  const [selectedScenarioId, setSelectedScenarioId] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);

  const [deleteTarget, setDeleteTarget] = React.useState<Report | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [mountedIso, setMountedIso] = React.useState<string | null>(null);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => {
      setMountedIso(new Date().toISOString());
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const liveSnapshot = React.useMemo(() => {
    if (!dataset || !mountedIso) return null;
    return buildReportSnapshot({
      business: dataset.business,
      customers: dataset.customers,
      brands: dataset.brands,
      analyses: dataset.analyses,
      analysisResults: dataset.analysisResults,
      recommendations: dataset.recommendations,
      scenarios: dataset.scenarios,
      selectedAnalysisId: selectedAnalysisId || null,
      selectedScenarioId: selectedScenarioId || null,
      generatedAt: mountedIso,
    });
  }, [dataset, selectedAnalysisId, selectedScenarioId, mountedIso]);

  if (loading) return <WorkspaceLoadingSkeleton />;
  if (error || !dataset || !liveSnapshot) {
    return (
      <WorkspaceErrorState
        error={error || "Workspace unavailable"}
        onRetry={refresh}
      />
    );
  }

  const handleDownloadPdf = (
    title = reportTitle,
    snapshot = liveSnapshot
  ) => {
    const doc = generateStayWisePdfDocument(title, snapshot);
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    doc.save(`${slug || "staywise-report"}.pdf`);
    pushToast({
      type: "success",
      title: "PDF report downloaded",
      description: `Saved ${slug}.pdf`,
    });
  };

  const handleDownloadCsv = () => {
    const csv = exportCustomersToCsv(dataset.customers);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `staywise-report-data-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      type: "success",
      title: "CSV exported",
      description: `Exported ${dataset.customers.length} customer records.`,
    });
  };

  const handleSaveReport = async () => {
    if (!reportTitle.trim()) return;
    setSaving(true);
    const res = await saveReport({
      title: reportTitle.trim(),
      analysisId: selectedAnalysisId || null,
      scenarioId: selectedScenarioId || null,
    });
    setSaving(false);
    pushToast({
      type: res.ok ? "success" : "error",
      title: res.ok ? "Report saved to history" : "Save failed",
      description: res.error,
    });
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Executive Reports &amp; Exports"
          subtitle="Preview, print, export PDF/CSV, or save historical executive retention snapshots."
          actions={
            <>
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print
              </Button>
              <Button variant="secondary" onClick={handleDownloadCsv}>
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                Export CSV
              </Button>
              <Button variant="primary" onClick={handleSaveReport} loading={saving}>
                <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                Save Record
              </Button>
              <Button variant="teal" onClick={() => handleDownloadPdf()}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </Button>
            </>
          }
        />

        {/* Configuration Bar */}
        <Card>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="rep-title"
                className="block text-xs font-semibold text-[#101827]"
              >
                Report Title
              </label>
              <input
                id="rep-title"
                type="text"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
              />
            </div>

            <div>
              <label
                htmlFor="rep-analysis"
                className="block text-xs font-semibold text-[#101827]"
              >
                Source Analysis
              </label>
              <select
                id="rep-analysis"
                value={selectedAnalysisId}
                onChange={(e) => setSelectedAnalysisId(e.target.value)}
                className="mt-1 block h-10 w-full rounded-lg border border-[#D8E0E8] bg-white px-3 text-sm text-[#101827]"
              >
                <option value="">Latest Workspace Evaluation</option>
                {dataset.analyses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rep-scenario"
                className="block text-xs font-semibold text-[#101827]"
              >
                Retention Lab Scenario
              </label>
              <select
                id="rep-scenario"
                value={selectedScenarioId}
                onChange={(e) => setSelectedScenarioId(e.target.value)}
                className="mt-1 block h-10 w-full rounded-lg border border-[#D8E0E8] bg-white px-3 text-sm text-[#101827]"
              >
                <option value="">Latest Saved Scenario</option>
                {dataset.scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Corporate Report Preview */}
      <Card className="overflow-hidden print:border-0 print:shadow-none">
        <div className="bg-[#26364A] px-6 py-5 text-white border-b-4 border-[#168C83]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#168C83]">
                <Shield className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-base font-bold tracking-wider">STAYWISE</p>
                <p className="text-xs text-[#CBD5E1]">
                  Why They Leave. What Makes Them Stay.
                </p>
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="font-semibold text-white">{liveSnapshot.businessName}</p>
              <p className="text-[#CBD5E1]">
                Report Date: {formatDate(liveSnapshot.generatedAt)}
              </p>
              {liveSnapshot.isDemoIncluded && (
                <p className="mt-0.5 text-[#FDE68A]">
                  Includes Synthetic Demonstration Data
                </p>
              )}
            </div>
          </div>
        </div>

        <CardContent className="space-y-6 p-6">
          <div>
            <h2 className="text-xl font-bold text-[#101827]">{reportTitle}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#40536A]">
              {liveSnapshot.executiveSummary}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 print-break-inside-avoid">
            {[
              { label: "Customers", val: liveSnapshot.kpis.totalCustomers },
              { label: "At-Risk", val: liveSnapshot.kpis.atRiskCustomers },
              { label: "Non-High-Risk", val: `${liveSnapshot.kpis.retentionRateEstimate}%` },
              { label: "Avg Satisfaction", val: `${liveSnapshot.kpis.avgSatisfaction}/100` },
              { label: "Competitors", val: liveSnapshot.kpis.competitorsTracked },
              { label: "Analyses", val: liveSnapshot.kpis.analysesCompleted },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-lg border border-[#D8E0E8] bg-[#FAFBFC] p-3 text-center"
              >
                <span className="block text-[11px] text-[#64748B]">{k.label}</span>
                <span className="mt-1 block text-lg font-bold text-[#101827]">
                  {k.val}
                </span>
              </div>
            ))}
          </div>

          <div className="grid gap-6 md:grid-cols-2 print-break-inside-avoid">
            <div>
              <h3 className="text-sm font-semibold text-[#26364A]">
                Switching-Risk Distribution
              </h3>
              <ul className="mt-2 space-y-2 text-xs text-[#40536A]">
                <li className="flex justify-between rounded-lg bg-[#DCFCE7]/50 px-3 py-2">
                  <span className="font-semibold text-[#15803D]">Low Risk (0–34)</span>
                  <span className="font-mono font-bold text-[#15803D]">
                    {liveSnapshot.riskDistribution.low}
                  </span>
                </li>
                <li className="flex justify-between rounded-lg bg-[#FEF3C7]/60 px-3 py-2">
                  <span className="font-semibold text-[#B45309]">Medium Risk (35–64)</span>
                  <span className="font-mono font-bold text-[#B45309]">
                    {liveSnapshot.riskDistribution.medium}
                  </span>
                </li>
                <li className="flex justify-between rounded-lg bg-[#FEE2E2]/60 px-3 py-2">
                  <span className="font-semibold text-[#B91C1C]">High Risk (65–100)</span>
                  <span className="font-mono font-bold text-[#B91C1C]">
                    {liveSnapshot.riskDistribution.high}
                  </span>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#26364A]">Important Findings</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-[#40536A]">
                {liveSnapshot.topFindings.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Competitor Comparison Table */}
          <div className="print-break-inside-avoid">
            <h3 className="mb-2 text-sm font-semibold text-[#26364A]">
              Competitor &amp; Brand Comparison (0–100)
            </h3>
            <div className="table-scroll-region">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-[#D8E0E8] bg-[#FAFBFC] font-semibold text-[#40536A]">
                  <tr>
                    <th scope="col" className="px-3 py-2">Brand</th>
                    <th scope="col" className="px-3 py-2">Weighted</th>
                    <th scope="col" className="px-3 py-2">Price</th>
                    <th scope="col" className="px-3 py-2">Delivery</th>
                    <th scope="col" className="px-3 py-2">Avail.</th>
                    <th scope="col" className="px-3 py-2">Service</th>
                    <th scope="col" className="px-3 py-2">Quality</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1F5]">
                  {liveSnapshot.brandComparison.map((b) => (
                    <tr key={b.name}>
                      <td className="px-3 py-2 font-semibold text-[#101827]">
                        {b.name} {b.isOwnBrand ? "(Own)" : ""}
                      </td>
                      <td className="px-3 py-2 font-mono font-bold text-[#168C83]">
                        {b.weightedScore.toFixed(1)}
                      </td>
                      <td className="px-3 py-2">{b.price}</td>
                      <td className="px-3 py-2">{b.delivery}</td>
                      <td className="px-3 py-2">{b.availability}</td>
                      <td className="px-3 py-2">{b.service}</td>
                      <td className="px-3 py-2">{b.quality}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recommendations */}
          <div className="print-break-inside-avoid">
            <h3 className="mb-2 text-sm font-semibold text-[#26364A]">
              Retention Recommendations
            </h3>
            <div className="grid gap-3 md:grid-cols-2">
              {liveSnapshot.recommendations.map((r, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[#D8E0E8] bg-[#FAFBFC] p-3 text-xs space-y-1"
                >
                  <div className="flex justify-between font-semibold">
                    <span className="text-[#168C83]">{r.impactCategory}</span>
                    <span className="uppercase text-[#40536A]">{r.priority}</span>
                  </div>
                  <p className="font-semibold text-[#101827]">{r.title}</p>
                  <p className="text-[#40536A]">{r.suggestedAction}</p>
                </div>
              ))}
            </div>
          </div>

          {liveSnapshot.scenarioComparison && (
            <div className="rounded-lg border border-[#6575B8]/40 bg-[#EEF2FF]/35 p-4 text-xs print-break-inside-avoid">
              <h3 className="text-sm font-semibold text-[#26364A]">
                Scenario Comparison: {liveSnapshot.scenarioComparison.name}
              </h3>
              <p className="mt-1 text-[#40536A]">
                Target Brand: <strong>{liveSnapshot.scenarioComparison.targetBrandName}</strong>{" "}
                · Simulated Avg Switching Risk:{" "}
                <strong>
                  {liveSnapshot.scenarioComparison.baselineRisk} →{" "}
                  {liveSnapshot.scenarioComparison.proposedRisk}
                </strong>{" "}
                · Agent #1 Wins:{" "}
                <strong>
                  {liveSnapshot.scenarioComparison.baselineFirstChoice} →{" "}
                  {liveSnapshot.scenarioComparison.proposedFirstChoice}
                </strong>
              </p>
            </div>
          )}

          {/* Methodology */}
          <div className="border-t border-[#EDF1F5] pt-4 text-xs text-[#64748B] print-break-inside-avoid">
            <h3 className="font-semibold text-[#26364A]">Methodology &amp; Limitations</h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              {liveSnapshot.methodologyAndLimitations.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Saved Reports History */}
      <Card className="no-print">
        <CardHeader>
          <CardTitle>Saved Report History ({dataset.reports.length})</CardTitle>
          <CardDescription>
            Previously generated report snapshots
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dataset.reports.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#64748B]">
              No saved reports yet. Click &ldquo;Save Record&rdquo; above to archive this snapshot.
            </p>
          ) : (
            <ul className="divide-y divide-[#EDF1F5]">
              {dataset.reports.map((rep) => (
                <li
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#101827]">{rep.title}</p>
                    <p className="text-[#64748B]">
                      Created {formatDate(rep.created_at)}
                      {rep.emailed_to ? ` · Emailed to ${rep.emailed_to}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDownloadPdf(rep.title, rep.report_snapshot)}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      PDF
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setDeleteTarget(rep)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          const res = await deleteReport(deleteTarget.id);
          setDeleting(false);
          setDeleteTarget(null);
          pushToast({
            type: res.ok ? "success" : "error",
            title: res.ok ? "Report deleted" : "Delete failed",
            description: res.error,
          });
        }}
        title="Delete report record?"
        message={`Remove "${deleteTarget?.title}" from saved report history?`}
        loading={deleting}
      />
    </div>
  );
}
