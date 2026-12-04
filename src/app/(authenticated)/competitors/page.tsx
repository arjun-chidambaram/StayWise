"use client";

import * as React from "react";
import { Building2, Info, Pencil, Plus, Star, Trash2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useWorkspace } from "@/components/providers/workspace-provider";
import {
  PageHeader,
  WorkspaceErrorState,
  WorkspaceLoadingSkeleton,
} from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog, ModalDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ChartContainer } from "@/components/charts/chart-container";
import { useToast } from "@/components/ui/toast";
import { BrandFormModal } from "@/components/competitors/brand-form-modal";
import {
  calculateGlobalBrandScore,
  DEFAULT_PREFERENCE_WEIGHTS,
} from "@/lib/analytics/engine";
import type { Brand } from "@/types/staywise";

export default function CompetitorsPage() {
  const { dataset, loading, error, refresh, addBrand, updateBrand, deleteBrand } =
    useWorkspace();
  const { pushToast } = useToast();

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingBrand, setEditingBrand] = React.useState<Brand | null>(null);
  const [inspectBrand, setInspectBrand] = React.useState<Brand | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Brand | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  if (loading) return <WorkspaceLoadingSkeleton />;
  if (error || !dataset) {
    return (
      <WorkspaceErrorState
        error={error || "Workspace unavailable"}
        onRetry={refresh}
      />
    );
  }

  const { brands, business } = dataset;
  const weights = business.default_weights || DEFAULT_PREFERENCE_WEIGHTS;

  const comparisonData = brands.map((b) => ({
    name: b.name.length > 14 ? `${b.name.slice(0, 13)}…` : b.name,
    Price: b.price_score,
    Delivery: b.delivery_score,
    Availability: b.availability_score,
    Service: b.service_score,
    Quality: b.quality_score,
  }));

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteBrand(deleteTarget.id);
    setDeleting(false);
    setDeleteTarget(null);
    pushToast({
      type: res.ok ? "success" : "error",
      title: res.ok ? "Brand deleted" : "Delete failed",
      description: res.ok ? `${deleteTarget.name} was removed.` : res.error,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Competitors &amp; Brand Benchmarks"
        subtitle="Track your own brand alongside competing brands across normalized 0–100 performance dimensions."
        actions={
          <Button
            onClick={() => {
              setEditingBrand(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Competitor / Brand
          </Button>
        }
      />

      {/* Scale Explanation Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#D8E0E8] bg-white p-3.5 text-xs text-[#40536A]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#168C83]" aria-hidden="true" />
        <div>
          <strong className="text-[#101827]">Standardized 0–100 Scoring Scale:</strong>{" "}
          0–39 indicates lagging performance, 40–69 indicates market average, and 70–100
          indicates competitive strength. Price Score represents price competitiveness
          (higher = more attractive pricing/value to customers).
        </div>
      </div>

      {brands.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No brands configured yet"
          description="Add your own brand and competing brands so STAYWISE can rank alternatives and calculate switching-risk indicators."
          action={
            <Button
              onClick={() => {
                setEditingBrand(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add First Brand
            </Button>
          }
        />
      ) : (
        <>
          {/* Brand Cards Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            {brands.map((brand) => {
              const weighted = calculateGlobalBrandScore(brand, weights);
              return (
                <Card
                  key={brand.id}
                  className={brand.is_own_brand ? "border-[#168C83]/60" : undefined}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle>{brand.name}</CardTitle>
                          {brand.is_own_brand && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDFA] px-2 py-0.5 text-[11px] font-semibold text-[#168C83]">
                              <Star className="h-3 w-3" aria-hidden="true" />
                              Your Brand
                            </span>
                          )}
                          {brand.is_demo && (
                            <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                              Demo
                            </span>
                          )}
                        </div>
                        <CardDescription>
                          {brand.category || "Direct Competitor"} · Reputation:{" "}
                          {brand.reputation_score}/100
                        </CardDescription>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-[#64748B]">Weighted Score</span>
                        <p className="text-xl font-bold text-[#101827]">
                          {weighted.toFixed(1)}
                        </p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {brand.description && (
                      <p className="text-xs text-[#40536A]">{brand.description}</p>
                    )}

                    <div className="grid grid-cols-5 gap-2 text-center">
                      {[
                        { label: "Price", val: brand.price_score },
                        { label: "Delivery", val: brand.delivery_score },
                        { label: "Avail.", val: brand.availability_score },
                        { label: "Service", val: brand.service_score },
                        { label: "Quality", val: brand.quality_score },
                      ].map((d) => (
                        <div
                          key={d.label}
                          className="rounded-lg border border-[#EDF1F5] bg-[#FAFBFC] py-2"
                        >
                          <span className="block text-[10px] font-medium text-[#64748B]">
                            {d.label}
                          </span>
                          <span className="mt-0.5 block text-sm font-bold text-[#101827]">
                            {d.val}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-[#EDF1F5] pt-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setInspectBrand(brand)}
                      >
                        Details
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditingBrand(brand);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setDeleteTarget(brand)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Multi-dimension Comparison Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Side-by-Side Dimension Comparison</CardTitle>
              <CardDescription>
                Compare Price, Delivery, Availability, Service, and Quality across all tracked brands
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer
                label="Side-by-side competitor comparison bar chart"
                height={310}
                summary={`Compares ${brands.length} brands across 5 normalized 0–100 dimensions.`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Price" fill="#26364A" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Delivery" fill="#168C83" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Availability" fill="#6575B8" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Service" fill="#D69A45" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Quality" fill="#64748B" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartContainer>
            </CardContent>
          </Card>
        </>
      )}

      <BrandFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initialBrand={editingBrand}
        onSubmit={async (payload) => {
          const res = editingBrand
            ? await updateBrand(editingBrand.id, payload)
            : await addBrand(payload);
          if (res.ok) {
            pushToast({
              type: "success",
              title: editingBrand ? "Brand updated" : "Brand added",
              description: `${String(payload.name)} saved.`,
            });
          }
          return res;
        }}
      />

      <ModalDialog
        open={Boolean(inspectBrand)}
        onClose={() => setInspectBrand(null)}
        title={inspectBrand?.name || "Brand Details"}
        description={inspectBrand?.category || undefined}
      >
        {inspectBrand && (
          <div className="space-y-3 text-sm text-[#40536A]">
            <p>{inspectBrand.description || "No description provided."}</p>
            <div className="rounded-lg border border-[#D8E0E8] bg-[#FAFBFC] p-3 text-xs space-y-1">
              <p>
                <strong>Weighted Score:</strong>{" "}
                {calculateGlobalBrandScore(inspectBrand, weights).toFixed(2)} / 100
              </p>
              <p>
                <strong>Reputation Score:</strong> {inspectBrand.reputation_score} / 100
              </p>
              <p>
                <strong>Notes:</strong> {inspectBrand.notes || "None"}
              </p>
            </div>
          </div>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete brand?"
        message={`Are you sure you want to remove "${deleteTarget?.name}" from your competitive benchmarks?`}
        loading={deleting}
      />
    </div>
  );
}
