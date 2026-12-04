import { describe, expect, it } from "vitest";
import { buildReportSnapshot } from "./builder";
import { generateStayWisePdfDocument } from "./pdf";
import { buildLocalDemoRecords } from "@/lib/demo-data";
import { analyzeCustomer, DEFAULT_PREFERENCE_WEIGHTS } from "@/lib/analytics/engine";

describe("STAYWISE Reports & PDF Generator", () => {
  it("builds a consistent portfolio report snapshot and generates a valid PDF buffer", () => {
    const { brands, customers } = buildLocalDemoRecords("biz-1");
    const now = "2026-12-04T10:00:00.000Z";
    const singleResult = analyzeCustomer(customers[0], brands, DEFAULT_PREFERENCE_WEIGHTS);
    const snapshot = buildReportSnapshot({
      business: {
        id: "biz-1",
        owner_id: "user-1",
        name: "Northstar Commerce",
        industry: "Retail",
        description: null,
        default_weights: DEFAULT_PREFERENCE_WEIGHTS,
        demo_seeded: true,
        created_at: now,
        updated_at: now,
      },
      customers,
      brands,
      analyses: [
        {
          id: "single-run",
          business_id: "biz-1",
          created_by: "user-1",
          title: "Single Customer Run",
          customer_id: customers[0].id,
          weights: DEFAULT_PREFERENCE_WEIGHTS,
          selected_brand_ids: brands.map((b) => b.id),
          ai_status: "deterministic_fallback",
          ai_provider: null,
          ai_narrative: null,
          overall_confidence: 90,
          is_demo: true,
          created_at: now,
          updated_at: now,
        },
      ],
      analysisResults: [{ ...singleResult, analysis_id: "single-run" }],
      recommendations: [],
      scenarios: [],
      generatedAt: now,
    });

    expect(snapshot.kpis.totalCustomers).toBe(15);
    expect(
      snapshot.riskDistribution.low +
        snapshot.riskDistribution.medium +
        snapshot.riskDistribution.high
    ).toBe(15);
    expect(snapshot.kpis.competitorsTracked).toBe(3);
    expect(snapshot.isDemoIncluded).toBe(true);
    expect(snapshot.methodologyAndLimitations.length).toBeGreaterThan(2);

    const doc = generateStayWisePdfDocument("Executive Retention Report", snapshot);
    const bytes = doc.output("arraybuffer");
    expect(bytes.byteLength).toBeGreaterThan(1500);
  });
});
