import { z } from "zod";

const optionalNullableScore = z
  .union([z.number().min(0).max(100), z.null()])
  .optional()
  .transform((v) => (v === undefined ? null : v));

const optionalNullablePositive = z
  .union([z.number().min(0), z.null()])
  .optional()
  .transform((v) => (v === undefined ? null : v));

export const preferenceWeightsSchema = z
  .object({
    price: z.number().min(0).max(100),
    delivery: z.number().min(0).max(100),
    availability: z.number().min(0).max(100),
    service: z.number().min(0).max(100),
    quality: z.number().min(0).max(100),
  })
  .refine(
    (w) => Math.abs(w.price + w.delivery + w.availability + w.service + w.quality - 100) <= 0.5,
    { message: "Preference weights must sum to 100%." }
  );

export const customerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(120),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .or(z.literal(""))
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  segment: z.string().trim().min(1, "Segment is required").max(80),
  preferred_brand: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  purchase_frequency: optionalNullablePositive,
  average_spending: optionalNullablePositive,
  price_sensitivity: optionalNullableScore,
  delivery_importance: optionalNullableScore,
  availability_importance: optionalNullableScore,
  service_importance: optionalNullableScore,
  quality_importance: optionalNullableScore,
  satisfaction_score: optionalNullableScore,
  loyalty_indicator: optionalNullableScore,
  last_purchase_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format")
    .or(z.literal(""))
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  notes: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
});

export const brandSchema = z.object({
  name: z.string().trim().min(1, "Brand name is required").max(120),
  description: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  category: z
    .string()
    .trim()
    .max(80)
    .nullable()
    .optional()
    .transform((v) => (v ? v : "Direct Competitor")),
  is_own_brand: z.boolean().default(false),
  price_score: z.number().int().min(0).max(100),
  delivery_score: z.number().int().min(0).max(100),
  availability_score: z.number().int().min(0).max(100),
  service_score: z.number().int().min(0).max(100),
  quality_score: z.number().int().min(0).max(100),
  reputation_score: z.number().int().min(0).max(100),
  notes: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
});

export const runAnalysisSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  customerId: z.string().uuid().nullable().optional(),
  brandIds: z.array(z.string().uuid()).min(1, "Select at least one brand to evaluate"),
  weights: preferenceWeightsSchema,
  includeAiNarrative: z.boolean().default(true),
});

export const scenarioSchema = z.object({
  name: z.string().trim().min(1, "Scenario name is required").max(120),
  target_brand_id: z.string().uuid().nullable().optional(),
  target_brand_name: z.string().trim().min(1).max(120),
  adjustments: z.object({
    priceDelta: z.number().min(-40).max(40),
    deliveryDelta: z.number().min(-40).max(40),
    availabilityDelta: z.number().min(-40).max(40),
    serviceDelta: z.number().min(-40).max(40),
    qualityDelta: z.number().min(-40).max(40),
  }),
  notes: z.string().trim().max(1000).nullable().optional(),
});
