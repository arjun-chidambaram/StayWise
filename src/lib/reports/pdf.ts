import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { ReportSnapshot } from "@/types/staywise";
import { formatDate } from "@/lib/utils";

export function generateStayWisePdfDocument(
  title: string,
  snapshot: ReportSnapshot
): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner (Executive Navy #26364A)
  doc.setFillColor(38, 54, 74);
  doc.rect(0, 0, pageWidth, 84, "F");

  // Teal Accent Stripe (#168C83)
  doc.setFillColor(22, 140, 131);
  doc.rect(0, 84, pageWidth, 4, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("STAYWISE", 40, 34);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(216, 224, 232);
  doc.text("Why They Leave. What Makes Them Stay.", 40, 50);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(snapshot.businessName, pageWidth - 40, 34, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(216, 224, 232);
  doc.text(`Generated ${formatDate(snapshot.generatedAt)}`, pageWidth - 40, 50, {
    align: "right",
  });

  if (snapshot.isDemoIncluded) {
    doc.setFontSize(8.5);
    doc.setTextColor(254, 243, 199);
    doc.text("Includes Synthetic Demonstration Data", pageWidth - 40, 66, {
      align: "right",
    });
  }

  let y = 112;

  // Report Title
  doc.setTextColor(16, 24, 39);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(title, 40, y);
  y += 22;

  // Executive Summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(38, 54, 74);
  doc.text("1. Executive Summary", 40, y);
  y += 14;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(snapshot.executiveSummary, pageWidth - 80);
  doc.text(summaryLines, 40, y);
  y += summaryLines.length * 13 + 14;

  // KPI Overview Table
  autoTable(doc, {
    startY: y,
    head: [
      [
        "Total Customers",
        "At-Risk Customers",
        "Non-High-Risk Share",
        "Avg Satisfaction",
        "Competitors",
        "Analyses",
      ],
    ],
    body: [
      [
        String(snapshot.kpis.totalCustomers),
        String(snapshot.kpis.atRiskCustomers),
        `${snapshot.kpis.retentionRateEstimate}%`,
        `${snapshot.kpis.avgSatisfaction}/100`,
        String(snapshot.kpis.competitorsTracked),
        String(snapshot.kpis.analysesCompleted),
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [64, 83, 106], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 9.5, halign: "center", fontStyle: "bold" },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // Risk Distribution
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(38, 54, 74);
  doc.text("2. Switching-Risk Distribution", 40, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    head: [["Risk Tier", "Threshold", "Customer Count", "Interpretation"]],
    body: [
      ["Low Risk", "0–34", String(snapshot.riskDistribution.low), "Strong brand alignment"],
      ["Medium Risk", "35–64", String(snapshot.riskDistribution.medium), "Monitor competitive gaps"],
      ["High Risk", "65–100", String(snapshot.riskDistribution.high), "Priority retention outreach"],
    ],
    theme: "striped",
    headStyles: { fillColor: [38, 54, 74], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 9 },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // Brand Comparison
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(38, 54, 74);
  doc.text("3. Brand & Competitor Comparison (0–100 Scale)", 40, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    head: [["Brand", "Weighted", "Price", "Delivery", "Avail.", "Service", "Quality"]],
    body: snapshot.brandComparison.map((b) => [
      b.isOwnBrand ? `${b.name} (Own)` : b.name,
      b.weightedScore.toFixed(1),
      String(b.price),
      String(b.delivery),
      String(b.availability),
      String(b.service),
      String(b.quality),
    ]),
    theme: "striped",
    headStyles: { fillColor: [38, 54, 74], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // Recommendations
  if (y > 680) {
    doc.addPage();
    y = 48;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(38, 54, 74);
  doc.text("4. Retention Recommendations", 40, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    head: [["Priority", "Recommendation", "Segment", "Suggested Action"]],
    body: snapshot.recommendations.map((r) => [
      r.priority.toUpperCase(),
      r.title,
      r.segment,
      r.suggestedAction,
    ]),
    theme: "grid",
    headStyles: { fillColor: [22, 140, 131], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 0: { cellWidth: 55 }, 1: { cellWidth: 130 }, 2: { cellWidth: 85 } },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // Scenario Comparison if present
  if (snapshot.scenarioComparison) {
    if (y > 700) {
      doc.addPage();
      y = 48;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(38, 54, 74);
    doc.text("5. Retention Lab Scenario Comparison (Simulated Estimate)", 40, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      head: [["Scenario", "Target Brand", "Avg Risk (Before -> After)", "First-Choice Wins"]],
      body: [
        [
          snapshot.scenarioComparison.name,
          snapshot.scenarioComparison.targetBrandName,
          `${snapshot.scenarioComparison.baselineRisk} -> ${snapshot.scenarioComparison.proposedRisk}`,
          `${snapshot.scenarioComparison.baselineFirstChoice} -> ${snapshot.scenarioComparison.proposedFirstChoice}`,
        ],
      ],
      theme: "grid",
      headStyles: { fillColor: [101, 117, 184], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 9 },
      margin: { left: 40, right: 40 },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  }

  // Methodology & Limitations
  if (y > 680) {
    doc.addPage();
    y = 48;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(38, 54, 74);
  doc.text("Methodology & Limitations", 40, y);
  y += 14;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  for (const note of snapshot.methodologyAndLimitations) {
    const lines = doc.splitTextToSize(`• ${note}`, pageWidth - 80);
    doc.text(lines, 40, y);
    y += lines.length * 11 + 4;
  }

  return doc;
}
