import { describe, expect, it } from "vitest";
import {
  analyzeCustomer,
  calculateGlobalBrandScore,
  classifyRisk,
  computeCustomerEffectiveWeights,
  DEFAULT_PREFERENCE_WEIGHTS,
  generateDeterministicRecommendations,
  normalizeWeights,
  simulateRetentionScenario,
} from "./engine";
import { buildLocalDemoRecords } from "@/lib/demo-data";
import type { Brand, Customer } from "@/types/staywise";

describe("STAYWISE Analytical Engine", () => {
  const { brands, customers } = buildLocalDemoRecords("biz-1");

  it("normalizes preference weights to sum to 1 and handles zero sum gracefully", () => {
    const normalized = normalizeWeights({
      price: 50,
      delivery: 50,
      availability: 50,
      service: 25,
      quality: 25,
    });
    const sum =
      normalized.price +
      normalized.delivery +
      normalized.availability +
      normalized.service +
      normalized.quality;
    expect(sum).toBeCloseTo(1, 5);
    expect(normalized.price).toBeCloseTo(0.25, 5);

    const zeroFallback = normalizeWeights({
      price: 0,
      delivery: 0,
      availability: 0,
      service: 0,
      quality: 0,
    });
    expect(zeroFallback.price).toBeCloseTo(0.25, 5);
    expect(zeroFallback.quality).toBeCloseTo(0.15, 5);
  });

  it("matches independently computed weighted brand score and customer preference ranking", () => {
    const brandA: Brand = {
      ...brands[0],
      id: "brand-a",
      name: "Brand A",
      is_own_brand: true,
      price_score: 80,
      delivery_score: 60,
      availability_score: 70,
      service_score: 90,
      quality_score: 100,
    };
    const brandB: Brand = {
      ...brands[1],
      id: "brand-b",
      name: "Brand B",
      is_own_brand: false,
      price_score: 50,
      delivery_score: 95,
      availability_score: 90,
      service_score: 70,
      quality_score: 75,
    };
    const weights = { price: 25, delivery: 25, availability: 20, service: 15, quality: 15 };

    // Independent manual check:
    // Brand A = 80*0.25 + 60*0.25 + 70*0.20 + 90*0.15 + 100*0.15 = 77.5
    // Brand B = 50*0.25 + 95*0.25 + 90*0.20 + 70*0.15 + 75*0.15 = 12.5 + 23.75 + 18 + 10.5 + 11.25 = 76.0
    expect(calculateGlobalBrandScore(brandA, weights)).toBe(77.5);
    expect(calculateGlobalBrandScore(brandB, weights)).toBe(76);

    // Customer with very high delivery importance (100) and low price sensitivity (0):
    // Raw effective weights:
    // price: 0.25*(0.5+0)=0.125, delivery: 0.25*(0.5+1)=0.375, avail: 0.20*1=0.20, serv: 0.15*1=0.15, qual: 0.15*1=0.15
    // Sum = 1.000!
    // Brand A customer match = 80*0.125 + 60*0.375 + 70*0.20 + 90*0.15 + 100*0.15 = 10 + 22.5 + 14 + 13.5 + 15 = 75.0
    // Brand B customer match = 50*0.125 + 95*0.375 + 90*0.20 + 70*0.15 + 75*0.15 = 6.25 + 35.625 + 18 + 10.5 + 11.25 = 81.625 -> 81.63
    const cust: Customer = {
      ...customers[0],
      preferred_brand: "Brand A",
      price_sensitivity: 0,
      delivery_importance: 100,
      availability_importance: 50,
      service_importance: 50,
      quality_importance: 50,
    };

    const eff = computeCustomerEffectiveWeights(cust, weights);
    expect(eff.delivery).toBeCloseTo(0.375, 5);

    const analysis = analyzeCustomer(cust, [brandA, brandB], weights);
    expect(analysis.best_brand_name).toBe("Brand B");
    expect(analysis.brand_rankings[0].customerMatchScore).toBeCloseTo(81.63, 1);
    expect(analysis.brand_rankings[1].customerMatchScore).toBeCloseTo(75.0, 1);
    expect(analysis.score_difference).toBeCloseTo(6.63, 1);
  });

  it("enforces exact switching-risk threshold boundaries (0-34, 35-64, 65-100)", () => {
    expect(classifyRisk(0)).toBe("low");
    expect(classifyRisk(34)).toBe("low");
    expect(classifyRisk(35)).toBe("medium");
    expect(classifyRisk(64)).toBe("medium");
    expect(classifyRisk(65)).toBe("high");
    expect(classifyRisk(100)).toBe("high");
  });

  it("produces low, medium, and high switching risks across realistic demo profiles", () => {
    const results = customers.map((c) => analyzeCustomer(c, brands, DEFAULT_PREFERENCE_WEIGHTS));
    const categories = new Set(results.map((r) => r.risk_category));
    expect(categories.has("low")).toBe(true);
    expect(categories.has("medium")).toBe(true);
    expect(categories.has("high")).toBe(true);

    for (const r of results) {
      expect(r.switching_risk_score).toBeGreaterThanOrEqual(0);
      expect(r.switching_risk_score).toBeLessThanOrEqual(100);
      expect(r.confidence_score).toBeGreaterThanOrEqual(15);
      expect(r.confidence_score).toBeLessThanOrEqual(100);
      expect(r.brand_rankings.length).toBe(brands.length);
      expect(r.risk_explanation.length).toBeGreaterThan(10);
      expect(r.agent_explanation.length).toBeGreaterThan(10);
    }
  });

  it("handles missing customer fields gracefully without silently treating them as negative values", () => {
    const sparseCustomer: Customer = {
      id: "cust-sparse",
      business_id: "biz-1",
      name: "Sparse Profile",
      email: null,
      segment: "General",
      preferred_brand: "Veloce Retail",
      purchase_frequency: null,
      average_spending: null,
      price_sensitivity: null,
      delivery_importance: null,
      availability_importance: null,
      service_importance: null,
      quality_importance: null,
      satisfaction_score: 90,
      loyalty_indicator: null,
      last_purchase_date: null,
      notes: null,
      is_demo: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const fullCustomer: Customer = {
      ...sparseCustomer,
      id: "cust-full",
      satisfaction_score: 90,
      loyalty_indicator: 90,
      purchase_frequency: 12,
      price_sensitivity: 50,
      delivery_importance: 50,
      availability_importance: 50,
      service_importance: 50,
      quality_importance: 50,
      last_purchase_date: new Date().toISOString().slice(0, 10),
    };

    const sparseRes = analyzeCustomer(sparseCustomer, brands, DEFAULT_PREFERENCE_WEIGHTS);
    const fullRes = analyzeCustomer(fullCustomer, brands, DEFAULT_PREFERENCE_WEIGHTS);

    expect(sparseRes.confidence_score).toBeLessThan(fullRes.confidence_score);
    expect(sparseRes.confidence_details.missingFields.length).toBeGreaterThan(5);
    expect(sparseRes.switching_risk_score).toBeLessThanOrEqual(34);
  });

  it("simulates Retention Lab adjustments without mutating baseline brands", () => {
    const ownBrand = brands.find((b) => b.is_own_brand)!;
    const originalSnapshot = JSON.stringify(brands);

    const sim = simulateRetentionScenario(
      customers,
      brands,
      ownBrand.id,
      {
        priceDelta: 5,
        deliveryDelta: 25,
        availabilityDelta: 15,
        serviceDelta: 5,
        qualityDelta: 5,
      },
      DEFAULT_PREFERENCE_WEIGHTS
    );

    expect(JSON.stringify(brands)).toBe(originalSnapshot);
    expect(sim.proposedSummary.averageTargetBrandScore).toBeGreaterThan(
      sim.baselineSummary.averageTargetBrandScore
    );
    expect(sim.proposedSummary.averageSwitchingRisk).toBeLessThanOrEqual(
      sim.baselineSummary.averageSwitchingRisk
    );
    expect(sim.proposedSummary.firstChoiceCount).toBeGreaterThanOrEqual(
      sim.baselineSummary.firstChoiceCount
    );
  });

  it("generates traceable deterministic recommendations", () => {
    const results = customers.map((c) => analyzeCustomer(c, brands, DEFAULT_PREFERENCE_WEIGHTS));
    const recs = generateDeterministicRecommendations(
      "biz-1",
      "analysis-1",
      customers,
      brands,
      results,
      true
    );
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => r.source === "deterministic")).toBe(true);
  });
});
