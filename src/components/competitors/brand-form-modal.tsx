"use client";

import * as React from "react";
import { ModalDialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { brandSchema } from "@/lib/validation";
import type { Brand } from "@/types/staywise";

interface BrandFormModalProps {
  open: boolean;
  onClose: () => void;
  initialBrand?: Brand | null;
  onSubmit: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
}

function BrandFormBody({
  initialBrand,
  onClose,
  onSubmit,
}: Omit<BrandFormModalProps, "open">) {
  const [name, setName] = React.useState(initialBrand?.name ?? "");
  const [category, setCategory] = React.useState(
    initialBrand?.category || "Direct Competitor"
  );
  const [description, setDescription] = React.useState(initialBrand?.description || "");
  const [isOwnBrand, setIsOwnBrand] = React.useState(
    initialBrand?.is_own_brand ?? false
  );
  const [priceScore, setPriceScore] = React.useState(initialBrand?.price_score ?? 70);
  const [deliveryScore, setDeliveryScore] = React.useState(
    initialBrand?.delivery_score ?? 75
  );
  const [availabilityScore, setAvailabilityScore] = React.useState(
    initialBrand?.availability_score ?? 75
  );
  const [serviceScore, setServiceScore] = React.useState(
    initialBrand?.service_score ?? 70
  );
  const [qualityScore, setQualityScore] = React.useState(
    initialBrand?.quality_score ?? 75
  );
  const [reputationScore, setReputationScore] = React.useState(
    initialBrand?.reputation_score ?? 75
  );
  const [notes, setNotes] = React.useState(initialBrand?.notes || "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = brandSchema.safeParse({
      name,
      category,
      description,
      is_own_brand: isOwnBrand,
      price_score: Number(priceScore),
      delivery_score: Number(deliveryScore),
      availability_score: Number(availabilityScore),
      service_score: Number(serviceScore),
      quality_score: Number(qualityScore),
      reputation_score: Number(reputationScore),
      notes,
    });

    if (!parsed.success) {
      setError(parsed.error.issues.map((i) => i.message).join(" • "));
      return;
    }

    setSaving(true);
    const res = await onSubmit(parsed.data);
    setSaving(false);

    if (!res.ok) {
      setError(res.error || "Failed to save brand.");
      return;
    }
    onClose();
  };

  return (
    <>
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="brand-name" className="block text-xs font-semibold text-[#101827]">
              Brand name <span aria-hidden="true">*</span>
            </label>
            <input
              id="brand-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
          </div>

          <div>
            <label htmlFor="brand-category" className="block text-xs font-semibold text-[#101827]">
              Product / service category
            </label>
            <input
              id="brand-category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            id="brand-own"
            type="checkbox"
            checked={isOwnBrand}
            onChange={(e) => setIsOwnBrand(e.target.checked)}
            className="h-4 w-4 rounded border-[#CBD5E1] accent-[#168C83]"
          />
          <label htmlFor="brand-own" className="text-xs font-medium text-[#101827]">
            This is our own brand (baseline benchmark)
          </label>
        </div>

        <div>
          <label htmlFor="brand-desc" className="block text-xs font-semibold text-[#101827]">
            Description (optional)
          </label>
          <input
            id="brand-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
          />
        </div>

        <fieldset className="rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] p-3.5">
          <legend className="px-1 text-xs font-semibold text-[#26364A]">
            Normalized Brand Scores (0–100)
          </legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            {[
              { id: "b-price", label: "Price score", val: priceScore, set: setPriceScore },
              { id: "b-del", label: "Delivery score", val: deliveryScore, set: setDeliveryScore },
              { id: "b-avail", label: "Availability score", val: availabilityScore, set: setAvailabilityScore },
              { id: "b-serv", label: "Customer service", val: serviceScore, set: setServiceScore },
              { id: "b-qual", label: "Quality score", val: qualityScore, set: setQualityScore },
              { id: "b-rep", label: "Overall reputation", val: reputationScore, set: setReputationScore },
            ].map((s) => (
              <div key={s.id}>
                <label htmlFor={s.id} className="block text-[11px] font-medium text-[#40536A]">
                  {s.label}
                </label>
                <input
                  id={s.id}
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={s.val}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className="mt-1 block w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-sm text-[#101827]"
                />
              </div>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="brand-notes" className="block text-xs font-semibold text-[#101827]">
            Additional notes (optional)
          </label>
          <textarea
            id="brand-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-[#EDF1F5] pt-4">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {initialBrand ? "Save Brand" : "Add Brand"}
          </Button>
        </div>
      </form>
    </>
  );
}

export function BrandFormModal({
  open,
  onClose,
  initialBrand,
  onSubmit,
}: BrandFormModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={initialBrand ? `Edit ${initialBrand.name}` : "Add Brand / Competitor"}
      description="All performance scores use a standardized 0–100 scale (100 = strongest competitive execution)."
      maxWidthClass="max-w-xl"
    >
      {open && (
        <BrandFormBody
          key={initialBrand?.id || "new-brand"}
          initialBrand={initialBrand}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    </ModalDialog>
  );
}
