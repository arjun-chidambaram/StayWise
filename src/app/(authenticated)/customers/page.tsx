"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import {
  PageHeader,
  WorkspaceErrorState,
  WorkspaceLoadingSkeleton,
} from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RiskBadge } from "@/components/ui/risk-badge";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { CustomerFormModal } from "@/components/customers/customer-form-modal";
import { CsvImportModal } from "@/components/customers/csv-import-modal";
import { analyzeCustomer, DEFAULT_PREFERENCE_WEIGHTS } from "@/lib/analytics/engine";
import { exportCustomersToCsv } from "@/lib/csv";
import { formatDate } from "@/lib/utils";
import type { Customer, RiskCategory } from "@/types/staywise";

const PAGE_SIZE = 10;

export default function CustomersPage() {
  const {
    dataset,
    loading,
    error,
    refresh,
    addCustomer,
    bulkImportCustomers,
    updateCustomer,
    deleteCustomer,
  } = useWorkspace();
  const { pushToast } = useToast();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [segmentFilter, setSegmentFilter] = React.useState("all");
  const [riskFilter, setRiskFilter] = React.useState<"all" | RiskCategory>("all");
  const [sortField, setSortField] = React.useState<
    "name" | "satisfaction" | "risk" | "last_purchase"
  >("risk");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [page, setPage] = React.useState(1);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingCustomer, setEditingCustomer] = React.useState<Customer | null>(null);
  const [csvOpen, setCsvOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Customer | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const customers = React.useMemo(() => dataset?.customers ?? [], [dataset?.customers]);
  const brands = React.useMemo(() => dataset?.brands ?? [], [dataset?.brands]);
  const weights = dataset?.business.default_weights || DEFAULT_PREFERENCE_WEIGHTS;

  const [referenceNow, setReferenceNow] = React.useState<number | null>(null);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => setReferenceNow(Date.now()));
    return () => cancelAnimationFrame(id);
  }, []);

  const enrichedCustomers = React.useMemo(() => {
    const refDate = referenceNow !== null ? new Date(referenceNow) : null;
    return customers.map((customer) => {
      const analysis =
        brands.length > 0 && refDate
          ? analyzeCustomer(customer, brands, weights, refDate)
          : null;
      return {
        customer,
        riskScore: analysis?.switching_risk_score ?? null,
        riskCategory: analysis?.risk_category ?? null,
        bestBrandName: analysis?.best_brand_name ?? null,
      };
    });
  }, [customers, brands, weights, referenceNow]);

  const segments = React.useMemo(
    () => Array.from(new Set(customers.map((c) => c.segment))).sort(),
    [customers]
  );

  const filteredAndSorted = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedCustomers
      .filter(({ customer, riskCategory }) => {
        if (q) {
          const match =
            customer.name.toLowerCase().includes(q) ||
            (customer.email || "").toLowerCase().includes(q) ||
            customer.segment.toLowerCase().includes(q) ||
            (customer.preferred_brand || "").toLowerCase().includes(q);
          if (!match) return false;
        }
        if (segmentFilter !== "all" && customer.segment !== segmentFilter) return false;
        if (riskFilter !== "all" && riskCategory !== riskFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === "asc" ? 1 : -1;
        switch (sortField) {
          case "name":
            return a.customer.name.localeCompare(b.customer.name) * dir;
          case "satisfaction":
            return (
              ((a.customer.satisfaction_score ?? -1) -
                (b.customer.satisfaction_score ?? -1)) *
              dir
            );
          case "last_purchase": {
            const ta = a.customer.last_purchase_date
              ? new Date(a.customer.last_purchase_date).getTime()
              : 0;
            const tb = b.customer.last_purchase_date
              ? new Date(b.customer.last_purchase_date).getTime()
              : 0;
            return (ta - tb) * dir;
          }
          case "risk":
          default:
            return ((a.riskScore ?? -1) - (b.riskScore ?? -1)) * dir;
        }
      });
  }, [enrichedCustomers, searchQuery, segmentFilter, riskFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredAndSorted.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  if (loading) return <WorkspaceLoadingSkeleton />;
  if (error || !dataset) {
    return (
      <WorkspaceErrorState
        error={error || "Workspace unavailable"}
        onRetry={refresh}
      />
    );
  }

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "name" ? "asc" : "desc");
    }
  };

  const handleExportCsv = () => {
    const rowsToExport = filteredAndSorted.map((x) => x.customer);
    const csv = exportCustomersToCsv(rowsToExport);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `staywise-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      type: "success",
      title: "CSV exported",
      description: `Exported ${rowsToExport.length} customer record(s).`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteCustomer(deleteTarget.id);
    setDeleting(false);
    setDeleteTarget(null);
    pushToast({
      type: res.ok ? "success" : "error",
      title: res.ok ? "Customer deleted" : "Delete failed",
      description: res.ok ? `${deleteTarget.name} was removed.` : res.error,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        subtitle="Manage customer preference profiles, satisfaction metrics, and switching-risk indicators."
        actions={
          <>
            <Button variant="secondary" onClick={() => setCsvOpen(true)}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import CSV
            </Button>
            <Button
              variant="secondary"
              onClick={handleExportCsv}
              disabled={filteredAndSorted.length === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV
            </Button>
            <Button
              onClick={() => {
                setEditingCustomer(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Customer
            </Button>
          </>
        }
      />

      {/* Search & Filters */}
      <Card>
        <CardContent className="py-4">
          <search>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="grid gap-3 md:grid-cols-4"
            >
              <div className="md:col-span-2">
                <label htmlFor="cust-search" className="block text-xs font-medium text-[#64748B]">
                  Search customers
                </label>
                <div className="relative mt-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id="cust-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Name, email, segment, or preferred brand..."
                    className="block w-full rounded-lg border border-[#D8E0E8] bg-white py-2 pl-9 pr-3 text-sm text-[#101827]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cust-seg-filter" className="block text-xs font-medium text-[#64748B]">
                  Segment
                </label>
                <select
                  id="cust-seg-filter"
                  value={segmentFilter}
                  onChange={(e) => {
                    setSegmentFilter(e.target.value);
                    setPage(1);
                  }}
                  className="mt-1 block h-10 w-full rounded-lg border border-[#D8E0E8] bg-white px-3 text-sm text-[#101827]"
                >
                  <option value="all">All segments</option>
                  {segments.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="cust-risk-filter" className="block text-xs font-medium text-[#64748B]">
                  Switching risk
                </label>
                <select
                  id="cust-risk-filter"
                  value={riskFilter}
                  onChange={(e) => {
                    setRiskFilter(e.target.value as "all" | RiskCategory);
                    setPage(1);
                  }}
                  className="mt-1 block h-10 w-full rounded-lg border border-[#D8E0E8] bg-white px-3 text-sm text-[#101827]"
                >
                  <option value="all">All risk tiers</option>
                  <option value="high">High Risk (65–100)</option>
                  <option value="medium">Medium Risk (35–64)</option>
                  <option value="low">Low Risk (0–34)</option>
                </select>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {customers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers in this workspace yet"
          description="Add individual customer profiles, import a CSV file, or load the 15 synthetic demonstration customers from the Dashboard."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => {
                  setEditingCustomer(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add First Customer
              </Button>
              <Button variant="secondary" onClick={() => setCsvOpen(true)}>
                <Upload className="h-4 w-4" aria-hidden="true" />
                Import CSV
              </Button>
            </div>
          }
        />
      ) : filteredAndSorted.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching customers"
          description="Try clearing your search query or adjusting the segment and risk filters."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearchQuery("");
                setSegmentFilter("all");
                setRiskFilter("all");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop / Tablet Table */}
          <Card className="hidden md:block overflow-hidden">
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="customer-table-caption"
              className="table-scroll-region"
            >
              <table className="w-full border-collapse text-left text-sm">
                <caption id="customer-table-caption" className="visually-hidden">
                  Customer directory with switching-risk indicators
                </caption>
                <thead className="border-b border-[#D8E0E8] bg-[#FAFBFC] text-xs font-semibold uppercase tracking-wide text-[#40536A]">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("name")}
                        className="inline-flex items-center gap-1 hover:text-[#101827] cursor-pointer"
                      >
                        Customer
                        <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Segment
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Preferred Brand
                    </th>
                    <th scope="col" className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("satisfaction")}
                        className="inline-flex items-center gap-1 hover:text-[#101827] cursor-pointer"
                      >
                        Satisfaction
                        <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("risk")}
                        className="inline-flex items-center gap-1 hover:text-[#101827] cursor-pointer"
                      >
                        Switching Risk
                        <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("last_purchase")}
                        className="inline-flex items-center gap-1 hover:text-[#101827] cursor-pointer"
                      >
                        Last Purchase
                        <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1F5]">
                  {pageItems.map(({ customer, riskCategory, riskScore }) => (
                    <tr key={customer.id} className="hover:bg-[#FAFBFC]">
                      <th scope="row" className="px-4 py-3 font-medium text-[#101827]">
                        <Link
                          href={`/customers/${customer.id}`}
                          className="hover:text-[#168C83] hover:underline"
                        >
                          {customer.name}
                        </Link>
                        <div className="flex items-center gap-2 text-xs font-normal text-[#64748B]">
                          <span>{customer.email || "No email"}</span>
                          {customer.is_demo && (
                            <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-semibold text-[#B45309]">
                              Demo
                            </span>
                          )}
                        </div>
                      </th>
                      <td className="px-4 py-3 text-xs text-[#40536A]">
                        {customer.segment}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#101827]">
                        {customer.preferred_brand || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-[#101827]">
                        {customer.satisfaction_score !== null
                          ? `${customer.satisfaction_score}/100`
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {riskCategory && riskScore !== null ? (
                          <RiskBadge category={riskCategory} score={riskScore} showScore />
                        ) : (
                          <span className="text-xs text-[#64748B]">Add brands</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {formatDate(customer.last_purchase_date)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Link
                            href={`/customers/${customer.id}`}
                            aria-label={`View profile for ${customer.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#40536A] hover:bg-[#E9EEF3]"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            aria-label={`Edit ${customer.name}`}
                            onClick={() => {
                              setEditingCustomer(customer);
                              setFormOpen(true);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#40536A] hover:bg-[#E9EEF3] cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${customer.name}`}
                            onClick={() => setDeleteTarget(customer)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {pageItems.map(({ customer, riskCategory, riskScore }) => (
              <Card key={customer.id}>
                <CardContent className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/customers/${customer.id}`}
                        className="text-sm font-semibold text-[#101827] hover:underline"
                      >
                        {customer.name}
                      </Link>
                      <p className="text-xs text-[#64748B]">
                        {customer.segment} · {customer.preferred_brand || "No preferred brand"}
                      </p>
                    </div>
                    {riskCategory && riskScore !== null && (
                      <RiskBadge category={riskCategory} score={riskScore} showScore />
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#40536A]">
                    <span>
                      Satisfaction:{" "}
                      <strong>
                        {customer.satisfaction_score !== null
                          ? `${customer.satisfaction_score}/100`
                          : "—"}
                      </strong>
                    </span>
                    <span>Last purchase: {formatDate(customer.last_purchase_date)}</span>
                  </div>
                  <div className="flex items-center justify-end gap-2 border-t border-[#EDF1F5] pt-2">
                    <Link
                      href={`/customers/${customer.id}`}
                      className="inline-flex h-9 items-center rounded-lg border border-[#D8E0E8] px-3 text-xs font-medium text-[#101827]"
                    >
                      View Profile
                    </Link>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditingCustomer(customer);
                        setFormOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setDeleteTarget(customer)}
                    >
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span>
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filteredAndSorted.length)} of{" "}
                {filteredAndSorted.length}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span>
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <CustomerFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initialCustomer={editingCustomer}
        brands={brands}
        onSubmit={async (payload) => {
          const res = editingCustomer
            ? await updateCustomer(editingCustomer.id, payload)
            : await addCustomer(payload);
          if (res.ok) {
            pushToast({
              type: "success",
              title: editingCustomer ? "Customer updated" : "Customer added",
              description: `${String(payload.name)} saved successfully.`,
            });
          }
          return res;
        }}
      />

      <CsvImportModal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        existingCustomers={customers}
        onImport={async (rows) => {
          const res = await bulkImportCustomers(rows);
          if (res.ok) {
            pushToast({
              type: "success",
              title: "CSV imported",
              description: `Added ${res.count || rows.length} customer record(s).`,
            });
          }
          return res;
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete customer?"
        message={`Are you sure you want to permanently remove "${deleteTarget?.name}"? Associated analysis history for this customer will also be removed.`}
        loading={deleting}
      />
    </div>
  );
}
