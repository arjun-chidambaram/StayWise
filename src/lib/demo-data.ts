import type { Brand, Customer } from "@/types/staywise";

export interface DemoBrandSeed {
  name: string;
  description: string;
  category: string;
  is_own_brand: boolean;
  price_score: number;
  delivery_score: number;
  availability_score: number;
  service_score: number;
  quality_score: number;
  reputation_score: number;
  notes: string;
}

export interface DemoCustomerSeed {
  name: string;
  email: string;
  segment: string;
  preferred_brand: string;
  purchase_frequency: number;
  average_spending: number;
  price_sensitivity: number | null;
  delivery_importance: number | null;
  availability_importance: number | null;
  service_importance: number | null;
  quality_importance: number | null;
  satisfaction_score: number | null;
  loyalty_indicator: number | null;
  last_purchase_date: string | null;
  notes: string;
}

export const DEMO_BRANDS: DemoBrandSeed[] = [
  {
    name: "Northstar Commerce",
    description: "Your flagship direct-to-consumer & omnichannel retail brand.",
    category: "Your Brand (Baseline)",
    is_own_brand: true,
    price_score: 68,
    delivery_score: 58,
    availability_score: 69,
    service_score: 83,
    quality_score: 85,
    reputation_score: 81,
    notes: "Strong product quality and support, but fulfillment speed trails top logistics rivals.",
  },
  {
    name: "Veloce Retail",
    description: "Fast-fulfillment competitor prioritized by speed-focused AI shopping agents.",
    category: "Direct Competitor",
    is_own_brand: false,
    price_score: 71,
    delivery_score: 94,
    availability_score: 90,
    service_score: 75,
    quality_score: 78,
    reputation_score: 83,
    notes: "Same-day/next-day delivery network with high SKU availability.",
  },
  {
    name: "ApexValue Direct",
    description: "Discount-led competitor aggressively targeting price-sensitive shoppers.",
    category: "Value Competitor",
    is_own_brand: false,
    price_score: 94,
    delivery_score: 74,
    availability_score: 79,
    service_score: 63,
    quality_score: 68,
    reputation_score: 71,
    notes: "Lowest unit pricing and frequent promotional bundles; leaner customer support.",
  },
  {
    name: "Lumina Craft",
    description: "Premium boutique brand competing on craftsmanship and concierge service.",
    category: "Premium Competitor",
    is_own_brand: false,
    price_score: 54,
    delivery_score: 76,
    availability_score: 68,
    service_score: 91,
    quality_score: 94,
    reputation_score: 89,
    notes: "High perceived quality and white-glove service at a premium price point.",
  },
];

function daysAgoIso(days: number, referenceDate = new Date()): string {
  const d = new Date(referenceDate);
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function getDemoCustomers(referenceDate = new Date()): DemoCustomerSeed[] {
  return [
  {
    name: "Elena Rostova",
    email: "elena.rostova@example.com",
    segment: "Fast-Delivery Seekers",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 9,
    average_spending: 240,
    price_sensitivity: 45,
    delivery_importance: 95,
    availability_importance: 88,
    service_importance: 60,
    quality_importance: 70,
    satisfaction_score: 38,
    loyalty_indicator: 29,
    last_purchase_date: daysAgoIso(108),
    notes: "Synthetic demo record: Repeatedly experienced 4-day shipping delays on urgent reorders.",
  },
  {
    name: "Marcus Vance",
    email: "marcus.vance@example.com",
    segment: "Price-Focused Shoppers",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 3,
    average_spending: 115,
    price_sensitivity: 95,
    delivery_importance: 55,
    availability_importance: 70,
    service_importance: 40,
    quality_importance: 52,
    satisfaction_score: 35,
    loyalty_indicator: 24,
    last_purchase_date: daysAgoIso(125),
    notes: "Synthetic demo record: Uses AI price-comparison agents before every checkout.",
  },
  {
    name: "Priya Nair",
    email: "priya.nair@example.com",
    segment: "VIP Loyalists",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 16,
    average_spending: 410,
    price_sensitivity: 28,
    delivery_importance: 65,
    availability_importance: 72,
    service_importance: 92,
    quality_importance: 94,
    satisfaction_score: 91,
    loyalty_indicator: 93,
    last_purchase_date: daysAgoIso(11),
    notes: "Synthetic demo record: High lifetime value advocate who values support responsiveness.",
  },
  {
    name: "Devon Brooks",
    email: "devon.brooks@example.com",
    segment: "Growth SMB",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 7,
    average_spending: 680,
    price_sensitivity: 62,
    delivery_importance: 86,
    availability_importance: 90,
    service_importance: 74,
    quality_importance: 78,
    satisfaction_score: 64,
    loyalty_indicator: 58,
    last_purchase_date: daysAgoIso(49),
    notes: "Synthetic demo record: Restocks office supplies monthly; sensitive to stockouts.",
  },
  {
    name: "Sophia Lin",
    email: "sophia.lin@example.com",
    segment: "Enterprise",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 14,
    average_spending: 1450,
    price_sensitivity: 35,
    delivery_importance: 70,
    availability_importance: 78,
    service_importance: 90,
    quality_importance: 92,
    satisfaction_score: 86,
    loyalty_indicator: 84,
    last_purchase_date: daysAgoIso(19),
    notes: "Synthetic demo record: Quarterly procurement buyer prioritizing reliability.",
  },
  {
    name: "Carlos Mendez",
    email: "carlos.mendez@example.com",
    segment: "Fast-Delivery Seekers",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 5,
    average_spending: 195,
    price_sensitivity: 58,
    delivery_importance: 91,
    availability_importance: 84,
    service_importance: 55,
    quality_importance: 65,
    satisfaction_score: 57,
    loyalty_indicator: 46,
    last_purchase_date: daysAgoIso(67),
    notes: "Synthetic demo record: Comparing delivery guarantees with Veloce Retail.",
  },
  {
    name: "Hannah Abbott",
    email: "hannah.abbott@example.com",
    segment: "VIP Loyalists",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 12,
    average_spending: 320,
    price_sensitivity: 40,
    delivery_importance: 60,
    availability_importance: 68,
    service_importance: 88,
    quality_importance: 86,
    satisfaction_score: 84,
    loyalty_indicator: 81,
    last_purchase_date: daysAgoIso(24),
    notes: "Synthetic demo record: Enrolled in annual loyalty membership.",
  },
  {
    name: "Tariq Al-Mansoor",
    email: "tariq.almansoor@example.com",
    segment: "Price-Focused Shoppers",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 3,
    average_spending: 95,
    price_sensitivity: 89,
    delivery_importance: 64,
    availability_importance: 60,
    service_importance: 45,
    quality_importance: 55,
    satisfaction_score: 61,
    loyalty_indicator: 41,
    last_purchase_date: daysAgoIso(84),
    notes: "Synthetic demo record: Responds strongly to seasonal discount campaigns.",
  },
  {
    name: "Claire Moreau",
    email: "claire.moreau@example.com",
    segment: "Enterprise",
    preferred_brand: "Lumina Craft",
    purchase_frequency: 10,
    average_spending: 1120,
    price_sensitivity: 22,
    delivery_importance: 68,
    availability_importance: 74,
    service_importance: 94,
    quality_importance: 96,
    satisfaction_score: 88,
    loyalty_indicator: 82,
    last_purchase_date: daysAgoIso(29),
    notes: "Synthetic demo record: Currently prefers Lumina Craft for premium tier.",
  },
  {
    name: "Noah Lindqvist",
    email: "noah.lindqvist@example.com",
    segment: "Growth SMB",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 8,
    average_spending: 510,
    price_sensitivity: 50,
    delivery_importance: 82,
    availability_importance: 85,
    service_importance: 75,
    quality_importance: 79,
    satisfaction_score: 72,
    loyalty_indicator: 66,
    last_purchase_date: daysAgoIso(36),
    notes: "Synthetic demo record: Moderate risk if competitor delivery gap widens.",
  },
  {
    name: "Amara Okafor",
    email: "amara.okafor@example.com",
    segment: "Fast-Delivery Seekers",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 2,
    average_spending: 165,
    price_sensitivity: 68,
    delivery_importance: 92,
    availability_importance: 91,
    service_importance: 50,
    quality_importance: 60,
    satisfaction_score: 36,
    loyalty_indicator: 24,
    last_purchase_date: daysAgoIso(140),
    notes: "Synthetic demo record: High churn risk after backordered item delayed twice.",
  },
  {
    name: "Lucas Sterling",
    email: "lucas.sterling@example.com",
    segment: "VIP Loyalists",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 15,
    average_spending: 390,
    price_sensitivity: 32,
    delivery_importance: 62,
    availability_importance: 70,
    service_importance: 86,
    quality_importance: 90,
    satisfaction_score: 94,
    loyalty_indicator: 95,
    last_purchase_date: daysAgoIso(8),
    notes: "Synthetic demo record: Very low switching risk; core brand ambassador.",
  },
  {
    name: "Mei-Ling Zhou",
    email: "meiling.zhou@example.com",
    segment: "Growth SMB",
    preferred_brand: "Veloce Retail",
    purchase_frequency: 6,
    average_spending: 420,
    price_sensitivity: 60,
    delivery_importance: 89,
    availability_importance: 86,
    service_importance: 70,
    quality_importance: 72,
    satisfaction_score: 78,
    loyalty_indicator: 69,
    last_purchase_date: daysAgoIso(31),
    notes: "Synthetic demo record: Currently buying primarily from Veloce Retail.",
  },
  {
    name: "Owen Gallagher",
    email: "owen.gallagher@example.com",
    segment: "Price-Focused Shoppers",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 4,
    average_spending: 140,
    price_sensitivity: 84,
    delivery_importance: 74,
    availability_importance: 76,
    service_importance: null,
    quality_importance: 62,
    satisfaction_score: 54,
    loyalty_indicator: 45,
    last_purchase_date: null,
    notes: "Synthetic demo record: Missing service & recency fields to illustrate confidence handling.",
  },
  {
    name: "Zara Patel",
    email: "zara.patel@example.com",
    segment: "Enterprise",
    preferred_brand: "Northstar Commerce",
    purchase_frequency: 11,
    average_spending: 980,
    price_sensitivity: 42,
    delivery_importance: 76,
    availability_importance: 80,
    service_importance: 88,
    quality_importance: 89,
    satisfaction_score: 79,
    loyalty_indicator: 74,
    last_purchase_date: daysAgoIso(22, referenceDate),
    notes: "Synthetic demo record: Balanced enterprise profile with steady satisfaction.",
  },
  ];
}

export function buildLocalDemoRecords(businessId: string): {
  brands: Brand[];
  customers: Customer[];
} {
  const nowDate = new Date();
  const now = nowDate.toISOString();
  const brands: Brand[] = DEMO_BRANDS.map((b, i) => ({
    id: `demo-brand-${i + 1}`,
    business_id: businessId,
    name: b.name,
    description: b.description,
    category: b.category,
    is_own_brand: b.is_own_brand,
    price_score: b.price_score,
    delivery_score: b.delivery_score,
    availability_score: b.availability_score,
    service_score: b.service_score,
    quality_score: b.quality_score,
    reputation_score: b.reputation_score,
    notes: b.notes,
    is_demo: true,
    created_at: now,
    updated_at: now,
  }));

  const customers: Customer[] = getDemoCustomers(nowDate).map((c, i) => ({
    id: `demo-cust-${i + 1}`,
    business_id: businessId,
    name: c.name,
    email: c.email,
    segment: c.segment,
    preferred_brand: c.preferred_brand,
    purchase_frequency: c.purchase_frequency,
    average_spending: c.average_spending,
    price_sensitivity: c.price_sensitivity,
    delivery_importance: c.delivery_importance,
    availability_importance: c.availability_importance,
    service_importance: c.service_importance,
    quality_importance: c.quality_importance,
    satisfaction_score: c.satisfaction_score,
    loyalty_indicator: c.loyalty_indicator,
    last_purchase_date: c.last_purchase_date,
    notes: c.notes,
    is_demo: true,
    created_at: now,
    updated_at: now,
  }));

  return { brands, customers };
}
