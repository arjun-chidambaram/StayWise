import Papa from "papaparse";
import type { Customer } from "@/types/staywise";
import { customerSchema } from "@/lib/validation";

export const CUSTOMER_CSV_TEMPLATE_HEADERS = [
  "name",
  "email",
  "segment",
  "preferred_brand",
  "purchase_frequency",
  "average_spending",
  "price_sensitivity",
  "delivery_importance",
  "availability_importance",
  "service_importance",
  "quality_importance",
  "satisfaction_score",
  "loyalty_indicator",
  "last_purchase_date",
  "notes",
] as const;

export interface CsvImportValidationError {
  row: number;
  message: string;
}

export interface ParsedCustomerCsvResult {
  validRows: ReturnType<typeof customerSchema.parse>[];
  errors: CsvImportValidationError[];
  duplicateWarnings: CsvImportValidationError[];
  totalRows: number;
}

function parseOptionalNumber(val: unknown): number | null {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : Number.NaN;
}

export function parseCustomersCsv(
  csvText: string,
  existingCustomers: Pick<Customer, "name" | "email" | "segment">[] = []
): ParsedCustomerCsvResult {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
  });

  const errors: CsvImportValidationError[] = [];
  const duplicateWarnings: CsvImportValidationError[] = [];
  const headers = parsed.meta.fields || [];

  if (headers.length === 0 || !headers.includes("name")) {
    return {
      validRows: [],
      errors: [
        {
          row: 1,
          message:
            'Missing required "name" column header. Expected headers include: name, email, segment, preferred_brand, satisfaction_score, etc.',
        },
      ],
      duplicateWarnings: [],
      totalRows: 0,
    };
  }

  for (const parseErr of parsed.errors) {
    errors.push({
      row: (parseErr.row ?? 0) + 2,
      message: parseErr.message || "Malformed CSV row",
    });
  }

  const seenEmailsInCsv = new Set<string>();
  const seenNameSegInCsv = new Set<string>();
  const existingEmails = new Set(
    existingCustomers
      .map((c) => c.email?.trim().toLowerCase())
      .filter((e): e is string => Boolean(e))
  );
  const existingNameSegs = new Set(
    existingCustomers.map(
      (c) => `${c.name.trim().toLowerCase()}::${c.segment.trim().toLowerCase()}`
    )
  );

  const validRows: ReturnType<typeof customerSchema.parse>[] = [];

  parsed.data.forEach((rawRow, idx) => {
    const rowNum = idx + 2;
    const candidate = {
      name: rawRow.name ?? "",
      email: rawRow.email ?? "",
      segment: rawRow.segment?.trim() || "General",
      preferred_brand: rawRow.preferred_brand ?? "",
      purchase_frequency: parseOptionalNumber(rawRow.purchase_frequency),
      average_spending: parseOptionalNumber(rawRow.average_spending),
      price_sensitivity: parseOptionalNumber(rawRow.price_sensitivity),
      delivery_importance: parseOptionalNumber(rawRow.delivery_importance),
      availability_importance: parseOptionalNumber(rawRow.availability_importance),
      service_importance: parseOptionalNumber(rawRow.service_importance),
      quality_importance: parseOptionalNumber(rawRow.quality_importance),
      satisfaction_score: parseOptionalNumber(rawRow.satisfaction_score),
      loyalty_indicator: parseOptionalNumber(rawRow.loyalty_indicator),
      last_purchase_date: rawRow.last_purchase_date ?? "",
      notes: rawRow.notes ?? "",
    };

    const result = customerSchema.safeParse(candidate);
    if (!result.success) {
      const issueSummary = result.error.issues
        .map((issue) => `${issue.path.join(".") || "field"}: ${issue.message}`)
        .join("; ");
      errors.push({ row: rowNum, message: issueSummary });
      return;
    }

    const emailKey = result.data.email?.trim().toLowerCase() || null;
    const nameSegKey = `${result.data.name.trim().toLowerCase()}::${result.data.segment
      .trim()
      .toLowerCase()}`;

    if ((emailKey && seenEmailsInCsv.has(emailKey)) || seenNameSegInCsv.has(nameSegKey)) {
      duplicateWarnings.push({
        row: rowNum,
        message: `Duplicate record inside CSV skipped (${result.data.name}).`,
      });
      return;
    }

    if (emailKey) seenEmailsInCsv.add(emailKey);
    seenNameSegInCsv.add(nameSegKey);

    if ((emailKey && existingEmails.has(emailKey)) || existingNameSegs.has(nameSegKey)) {
      duplicateWarnings.push({
        row: rowNum,
        message: `Matches existing workspace customer (${result.data.name}); skipped to prevent duplicates.`,
      });
      return;
    }

    validRows.push(result.data);
  });

  return {
    validRows,
    errors,
    duplicateWarnings,
    totalRows: parsed.data.length,
  };
}

export function exportCustomersToCsv(customers: Customer[]): string {
  const rows = customers.map((c) => ({
    name: c.name,
    email: c.email ?? "",
    segment: c.segment,
    preferred_brand: c.preferred_brand ?? "",
    purchase_frequency: c.purchase_frequency ?? "",
    average_spending: c.average_spending ?? "",
    price_sensitivity: c.price_sensitivity ?? "",
    delivery_importance: c.delivery_importance ?? "",
    availability_importance: c.availability_importance ?? "",
    service_importance: c.service_importance ?? "",
    quality_importance: c.quality_importance ?? "",
    satisfaction_score: c.satisfaction_score ?? "",
    loyalty_indicator: c.loyalty_indicator ?? "",
    last_purchase_date: c.last_purchase_date ?? "",
    notes: c.notes ?? "",
  }));

  return Papa.unparse(rows, {
    columns: [...CUSTOMER_CSV_TEMPLATE_HEADERS],
  });
}

export function getSampleCsvTemplate(): string {
  return [
    CUSTOMER_CSV_TEMPLATE_HEADERS.join(","),
    "Jordan Taylor,jordan.taylor@example.com,Growth SMB,Northstar Commerce,8,340,55,85,80,70,75,72,68,2026-11-15,Values 2-day delivery",
  ].join("\n");
}
