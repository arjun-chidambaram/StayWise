"use client";

import * as React from "react";
import { ModalDialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { customerSchema } from "@/lib/validation";
import type { Brand, Customer } from "@/types/staywise";

interface CustomerFormModalProps {
  open: boolean;
  onClose: () => void;
  initialCustomer?: Customer | null;
  brands: Brand[];
  onSubmit: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
}

function toNumberOrNull(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : Number.NaN;
}

function CustomerFormBody({
  initialCustomer,
  brands,
  onClose,
  onSubmit,
}: Omit<CustomerFormModalProps, "open">) {
  const [name, setName] = React.useState(initialCustomer?.name ?? "");
  const [email, setEmail] = React.useState(initialCustomer?.email ?? "");
  const [segment, setSegment] = React.useState(initialCustomer?.segment ?? "Growth SMB");
  const [preferredBrand, setPreferredBrand] = React.useState(
    initialCustomer?.preferred_brand ??
      (brands.find((b) => b.is_own_brand)?.name || "")
  );
  const [purchaseFrequency, setPurchaseFrequency] = React.useState(
    initialCustomer?.purchase_frequency != null
      ? String(initialCustomer.purchase_frequency)
      : ""
  );
  const [averageSpending, setAverageSpending] = React.useState(
    initialCustomer?.average_spending != null
      ? String(initialCustomer.average_spending)
      : ""
  );
  const [priceSensitivity, setPriceSensitivity] = React.useState(
    initialCustomer
      ? initialCustomer.price_sensitivity != null
        ? String(initialCustomer.price_sensitivity)
        : ""
      : "50"
  );
  const [deliveryImportance, setDeliveryImportance] = React.useState(
    initialCustomer
      ? initialCustomer.delivery_importance != null
        ? String(initialCustomer.delivery_importance)
        : ""
      : "75"
  );
  const [availabilityImportance, setAvailabilityImportance] = React.useState(
    initialCustomer
      ? initialCustomer.availability_importance != null
        ? String(initialCustomer.availability_importance)
        : ""
      : "70"
  );
  const [serviceImportance, setServiceImportance] = React.useState(
    initialCustomer
      ? initialCustomer.service_importance != null
        ? String(initialCustomer.service_importance)
        : ""
      : "70"
  );
  const [qualityImportance, setQualityImportance] = React.useState(
    initialCustomer
      ? initialCustomer.quality_importance != null
        ? String(initialCustomer.quality_importance)
        : ""
      : "75"
  );
  const [satisfactionScore, setSatisfactionScore] = React.useState(
    initialCustomer
      ? initialCustomer.satisfaction_score != null
        ? String(initialCustomer.satisfaction_score)
        : ""
      : "75"
  );
  const [loyaltyIndicator, setLoyaltyIndicator] = React.useState(
    initialCustomer
      ? initialCustomer.loyalty_indicator != null
        ? String(initialCustomer.loyalty_indicator)
        : ""
      : "70"
  );
  const [lastPurchaseDate, setLastPurchaseDate] = React.useState(
    initialCustomer?.last_purchase_date ?? ""
  );
  const [notes, setNotes] = React.useState(initialCustomer?.notes ?? "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const candidate = {
      name,
      email,
      segment,
      preferred_brand: preferredBrand,
      purchase_frequency: toNumberOrNull(purchaseFrequency),
      average_spending: toNumberOrNull(averageSpending),
      price_sensitivity: toNumberOrNull(priceSensitivity),
      delivery_importance: toNumberOrNull(deliveryImportance),
      availability_importance: toNumberOrNull(availabilityImportance),
      service_importance: toNumberOrNull(serviceImportance),
      quality_importance: toNumberOrNull(qualityImportance),
      satisfaction_score: toNumberOrNull(satisfactionScore),
      loyalty_indicator: toNumberOrNull(loyaltyIndicator),
      last_purchase_date: lastPurchaseDate,
      notes,
    };

    const parsed = customerSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(
        parsed.error.issues
          .map((i) => `${i.path.join(".") || "Field"}: ${i.message}`)
          .join(" • ")
      );
      return;
    }

    setSaving(true);
    const res = await onSubmit(parsed.data);
    setSaving(false);

    if (!res.ok) {
      setError(res.error || "Unable to save customer.");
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

      <form onSubmit={handleFormSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cust-name" className="block text-xs font-semibold text-[#101827]">
              Customer name <span aria-hidden="true">*</span>
            </label>
            <input
              id="cust-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
          </div>

          <div>
            <label htmlFor="cust-email" className="block text-xs font-semibold text-[#101827]">
              Email (optional)
            </label>
            <input
              id="cust-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
          </div>

          <div>
            <label htmlFor="cust-segment" className="block text-xs font-semibold text-[#101827]">
              Customer segment <span aria-hidden="true">*</span>
            </label>
            <input
              id="cust-segment"
              type="text"
              required
              list="staywise-segments"
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
            <datalist id="staywise-segments">
              <option value="Enterprise" />
              <option value="Growth SMB" />
              <option value="VIP Loyalists" />
              <option value="Fast-Delivery Seekers" />
              <option value="Price-Focused Shoppers" />
              <option value="General" />
            </datalist>
          </div>

          <div>
            <label htmlFor="cust-brand" className="block text-xs font-semibold text-[#101827]">
              Currently preferred brand
            </label>
            <input
              id="cust-brand"
              type="text"
              list="staywise-brand-options"
              value={preferredBrand}
              onChange={(e) => setPreferredBrand(e.target.value)}
              placeholder="e.g. Northstar Commerce"
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
            <datalist id="staywise-brand-options">
              {brands.map((b) => (
                <option key={b.id} value={b.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="cust-freq" className="block text-xs font-semibold text-[#101827]">
              Purchase frequency (orders/year)
            </label>
            <input
              id="cust-freq"
              type="number"
              min={0}
              step="0.5"
              value={purchaseFrequency}
              onChange={(e) => setPurchaseFrequency(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
          </div>

          <div>
            <label htmlFor="cust-spend" className="block text-xs font-semibold text-[#101827]">
              Average order spending (USD)
            </label>
            <input
              id="cust-spend"
              type="number"
              min={0}
              step="1"
              value={averageSpending}
              onChange={(e) => setAverageSpending(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
            />
          </div>
        </div>

        <fieldset className="rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] p-3.5">
          <legend className="px-1 text-xs font-semibold text-[#26364A]">
            Preference Profile &amp; Sentiment (0–100 scale, optional)
          </legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-4">
            {[
              { id: "pref-price", label: "Price sensitivity", val: priceSensitivity, set: setPriceSensitivity },
              { id: "pref-del", label: "Delivery imp.", val: deliveryImportance, set: setDeliveryImportance },
              { id: "pref-avail", label: "Availability imp.", val: availabilityImportance, set: setAvailabilityImportance },
              { id: "pref-serv", label: "Service imp.", val: serviceImportance, set: setServiceImportance },
              { id: "pref-qual", label: "Quality imp.", val: qualityImportance, set: setQualityImportance },
              { id: "pref-sat", label: "Satisfaction", val: satisfactionScore, set: setSatisfactionScore },
              { id: "pref-loy", label: "Loyalty", val: loyaltyIndicator, set: setLoyaltyIndicator },
            ].map((f) => (
              <div key={f.id}>
                <label htmlFor={f.id} className="block text-[11px] font-medium text-[#40536A]">
                  {f.label}
                </label>
                <input
                  id={f.id}
                  type="number"
                  min={0}
                  max={100}
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-sm text-[#101827]"
                />
              </div>
            ))}

            <div>
              <label htmlFor="cust-last-date" className="block text-[11px] font-medium text-[#40536A]">
                Last purchase date
              </label>
              <input
                id="cust-last-date"
                type="date"
                value={lastPurchaseDate}
                onChange={(e) => setLastPurchaseDate(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-sm text-[#101827]"
              />
            </div>
          </div>
        </fieldset>

        <div>
          <label htmlFor="cust-notes" className="block text-xs font-semibold text-[#101827]">
            Account notes (optional)
          </label>
          <textarea
            id="cust-notes"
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
            {initialCustomer ? "Save Changes" : "Add Customer"}
          </Button>
        </div>
      </form>
    </>
  );
}

export function CustomerFormModal({
  open,
  onClose,
  initialCustomer,
  brands,
  onSubmit,
}: CustomerFormModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={initialCustomer ? `Edit ${initialCustomer.name}` : "Add Customer"}
      description="Fields marked with * are required. Leave optional metrics blank if unknown; STAYWISE adjusts analysis confidence automatically."
      maxWidthClass="max-w-2xl"
    >
      {open && (
        <CustomerFormBody
          key={initialCustomer?.id || "new-customer"}
          initialCustomer={initialCustomer}
          brands={brands}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    </ModalDialog>
  );
}
