import { describe, expect, it } from "vitest";
import { exportCustomersToCsv, parseCustomersCsv } from "./csv";
import { buildLocalDemoRecords } from "./demo-data";

describe("STAYWISE CSV Import & Export", () => {
  it("parses valid CSV rows and reports invalid rows cleanly", () => {
    const csv = [
      "name,email,segment,preferred_brand,satisfaction_score",
      "Ava Chen,ava@example.com,Enterprise,Northstar Commerce,88",
      "Invalid Score,bad-email,General,Northstar Commerce,140",
    ].join("\n");

    const parsed = parseCustomersCsv(csv);
    expect(parsed.totalRows).toBe(2);
    expect(parsed.validRows.length).toBe(1);
    expect(parsed.validRows[0].name).toBe("Ava Chen");
    expect(parsed.errors.length).toBe(1);
    expect(parsed.errors[0].row).toBe(3);
  });

  it("detects and skips duplicate rows inside CSV and against existing workspace customers", () => {
    const { customers } = buildLocalDemoRecords("biz-1");
    const existing = customers.slice(0, 1); // Elena Rostova
    const csv = [
      "name,email,segment,satisfaction_score",
      "Elena Rostova,elena.rostova@example.com,Fast-Delivery Seekers,55",
      "Samira Ali,samira@example.com,Enterprise,82",
      "Samira Ali Duplicate,samira@example.com,Enterprise,80",
    ].join("\n");

    const parsed = parseCustomersCsv(csv, existing);
    expect(parsed.validRows.length).toBe(1);
    expect(parsed.validRows[0].name).toBe("Samira Ali");
    expect(parsed.duplicateWarnings.length).toBe(2);
  });

  it("rejects CSV missing required name column", () => {
    const csv = "email,segment\nuser@example.com,General";
    const parsed = parseCustomersCsv(csv);
    expect(parsed.validRows.length).toBe(0);
    expect(parsed.errors[0].message).toContain("name");
  });

  it("exports customers to valid CSV round-trip", () => {
    const { customers } = buildLocalDemoRecords("biz-1");
    const csv = exportCustomersToCsv(customers.slice(0, 3));
    const parsed = parseCustomersCsv(csv);
    expect(parsed.errors.length).toBe(0);
    expect(parsed.validRows.length).toBe(3);
  });
});
