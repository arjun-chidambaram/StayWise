import { describe, expect, it } from "vitest";
import {
  brandSchema,
  customerSchema,
  preferenceWeightsSchema,
  scenarioSchema,
} from "./validation";

describe("STAYWISE Input Validation Schemas", () => {
  it("enforces preference weights summing to 100%", () => {
    expect(
      preferenceWeightsSchema.safeParse({
        price: 25,
        delivery: 25,
        availability: 20,
        service: 15,
        quality: 15,
      }).success
    ).toBe(true);

    expect(
      preferenceWeightsSchema.safeParse({
        price: 50,
        delivery: 50,
        availability: 20,
        service: 15,
        quality: 15,
      }).success
    ).toBe(false);
  });

  it("validates customer boundaries and optional fields", () => {
    expect(
      customerSchema.safeParse({
        name: "Boundary Customer",
        email: "",
        segment: "Enterprise",
        satisfaction_score: 0,
        loyalty_indicator: 100,
      }).success
    ).toBe(true);

    expect(
      customerSchema.safeParse({
        name: "Out of Range",
        segment: "Enterprise",
        satisfaction_score: 105,
      }).success
    ).toBe(false);
  });

  it("validates brand score ranges (0-100 integers)", () => {
    expect(
      brandSchema.safeParse({
        name: "Valid Rival",
        price_score: 0,
        delivery_score: 100,
        availability_score: 75,
        service_score: 80,
        quality_score: 90,
        reputation_score: 85,
      }).success
    ).toBe(true);

    expect(
      brandSchema.safeParse({
        name: "Invalid Rival",
        price_score: -5,
        delivery_score: 100,
        availability_score: 75,
        service_score: 80,
        quality_score: 90,
        reputation_score: 85,
      }).success
    ).toBe(false);
  });

  it("validates scenario adjustments and out-of-range bounds", () => {
    expect(
      scenarioSchema.safeParse({
        name: "Delivery +15",
        target_brand_name: "Northstar",
        adjustments: {
          priceDelta: 0,
          deliveryDelta: 15,
          availabilityDelta: 0,
          serviceDelta: 0,
          qualityDelta: 0,
        },
      }).success
    ).toBe(true);

    expect(
      scenarioSchema.safeParse({
        name: "Invalid Delta",
        target_brand_name: "Northstar",
        adjustments: {
          priceDelta: 60,
          deliveryDelta: 0,
          availabilityDelta: 0,
          serviceDelta: 0,
          qualityDelta: 0,
        },
      }).success
    ).toBe(false);
  });
});
