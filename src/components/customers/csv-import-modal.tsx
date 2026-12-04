"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Download, Upload } from "lucide-react";
import { ModalDialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  getSampleCsvTemplate,
  parseCustomersCsv,
  type ParsedCustomerCsvResult,
} from "@/lib/csv";

import type { Customer } from "@/types/staywise";

const MAX_CSV_BYTES = 2 * 1024 * 1024;

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
  existingCustomers?: Customer[];
  onImport: (rows: Record<string, unknown>[]) => Promise<{ ok: boolean; error?: string; count?: number }>;
}

function CsvImportBody({
  existingCustomers = [],
  onClose,
  onImport,
}: Omit<CsvImportModalProps, "open">) {
  const [parsed, setParsed] = React.useState<ParsedCustomerCsvResult | null>(null);
  const [fileName, setFileName] = React.useState<string>("");
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [importing, setImporting] = React.useState(false);

  const handleDownloadTemplate = () => {
    const csv = getSampleCsvTemplate();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "staywise-customers-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setParsed(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setFileError("Please select a valid .csv file.");
      return;
    }

    if (file.size > MAX_CSV_BYTES) {
      setFileError("CSV file exceeds the 2 MB size limit.");
      return;
    }

    setFileName(file.name);
    const text = await file.text();
    const res = parseCustomersCsv(text, existingCustomers);
    setParsed(res);
  };

  const handleConfirmImport = async () => {
    if (!parsed || parsed.validRows.length === 0) return;
    setImporting(true);
    const res = await onImport(parsed.validRows as unknown as Record<string, unknown>[]);
    setImporting(false);
    if (!res.ok) {
      setFileError(res.error || "Import failed");
      return;
    }
    onClose();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] p-3.5">
        <div>
          <p className="text-xs font-semibold text-[#101827]">Need the CSV schema?</p>
          <p className="text-[11px] text-[#64748B]">
            Required column: <code className="font-mono">name</code>. Max file size: 2 MB.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleDownloadTemplate}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Sample CSV
        </Button>
      </div>

      <div>
        <label htmlFor="csv-upload-input" className="block text-xs font-semibold text-[#101827]">
          Select CSV file
        </label>
        <input
          id="csv-upload-input"
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileChange}
          className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#101827] file:mr-3 file:rounded-md file:border-0 file:bg-[#E9EEF3] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#26364A]"
        />
      </div>

      {fileError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEE2E2] p-3 text-xs text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{fileError}</span>
        </div>
      )}

      {parsed && (
        <div className="space-y-3 rounded-xl border border-[#D8E0E8] p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#101827]">
              Validation Summary ({fileName})
            </span>
            <span className="text-[#64748B]">{parsed.totalRows} row(s) inspected</span>
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {parsed.validRows.length} valid row(s)
            </span>
            {parsed.errors.length > 0 && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#B91C1C]">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {parsed.errors.length} invalid row(s)
              </span>
            )}
            {parsed.duplicateWarnings.length > 0 && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#B45309]">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {parsed.duplicateWarnings.length} duplicate(s) skipped
              </span>
            )}
          </div>

          {parsed.duplicateWarnings.length > 0 && (
            <div className="max-h-28 overflow-y-auto rounded-lg border border-[#FDE68A] bg-[#FEF3C7]/60 p-2.5 text-xs text-[#92400E]">
              <p className="font-semibold">Duplicates skipped:</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {parsed.duplicateWarnings.slice(0, 10).map((w, i) => (
                  <li key={i}>
                    Row {w.row}: {w.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {parsed.errors.length > 0 && (
            <div className="max-h-36 overflow-y-auto rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#B91C1C]">
              <p className="font-semibold">Row validation errors:</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {parsed.errors.slice(0, 15).map((err, i) => (
                  <li key={i}>
                    Row {err.row}: {err.message}
                  </li>
                ))}
                {parsed.errors.length > 15 && (
                  <li>...and {parsed.errors.length - 15} more errors.</li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end gap-3 border-t border-[#EDF1F5] pt-4">
        <Button variant="secondary" onClick={onClose} disabled={importing}>
          Cancel
        </Button>
        <Button
          variant="teal"
          disabled={!parsed || parsed.validRows.length === 0}
          loading={importing}
          onClick={handleConfirmImport}
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Import {parsed?.validRows.length || 0} Valid Row(s)
        </Button>
      </div>
    </div>
  );
}

export function CsvImportModal({
  open,
  onClose,
  existingCustomers,
  onImport,
}: CsvImportModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Import Customers from CSV"
      description="Upload a CSV file with headers such as name, email, segment, preferred_brand, satisfaction_score, and preference dimensions (0–100)."
      maxWidthClass="max-w-xl"
    >
      {open && (
        <CsvImportBody
          existingCustomers={existingCustomers}
          onClose={onClose}
          onImport={onImport}
        />
      )}
    </ModalDialog>
  );
}
