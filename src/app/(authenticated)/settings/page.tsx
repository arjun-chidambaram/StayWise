"use client";

import * as React from "react";
import { CheckCircle2, DatabaseZap, Save, Scale, Trash2, XCircle } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import {
  PageHeader,
  WorkspaceErrorState,
  WorkspaceLoadingSkeleton,
} from "@/components/layout/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { DEFAULT_PREFERENCE_WEIGHTS } from "@/lib/analytics/engine";
import type { PreferenceWeights, WorkspaceDataset } from "@/types/staywise";

function SettingsForm({
  dataset,
  updateSettings,
}: {
  dataset: WorkspaceDataset;
  updateSettings: (payload: {
    full_name?: string;
    business_name?: string;
    industry?: string | null;
    description?: string | null;
    default_weights?: PreferenceWeights;
  }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const { pushToast } = useToast();

  const [fullName, setFullName] = React.useState(dataset.profile.full_name || "");
  const [businessName, setBusinessName] = React.useState(dataset.business.name || "");
  const [industry, setIndustry] = React.useState(dataset.business.industry || "");
  const [description, setDescription] = React.useState(
    dataset.business.description || ""
  );
  const [weights, setWeights] = React.useState<PreferenceWeights>(
    dataset.business.default_weights || DEFAULT_PREFERENCE_WEIGHTS
  );
  const [saving, setSaving] = React.useState(false);

  const weightSum =
    weights.price +
    weights.delivery +
    weights.availability +
    weights.service +
    weights.quality;
  const isSumValid = Math.abs(weightSum - 100) <= 0.5;

  const handleNormalize = () => {
    if (weightSum <= 0) {
      setWeights({ ...DEFAULT_PREFERENCE_WEIGHTS });
      return;
    }
    const f = 100 / weightSum;
    const p = Math.round(weights.price * f);
    const d = Math.round(weights.delivery * f);
    const a = Math.round(weights.availability * f);
    const s = Math.round(weights.service * f);
    const q = Math.max(0, 100 - (p + d + a + s));
    setWeights({ price: p, delivery: d, availability: a, service: s, quality: q });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSumValid) {
      pushToast({
        type: "error",
        title: "Invalid preference weights",
        description: "Weights must sum to 100%.",
      });
      return;
    }
    setSaving(true);
    const res = await updateSettings({
      full_name: fullName.trim(),
      business_name: businessName.trim(),
      industry: industry.trim() || null,
      description: description.trim() || null,
      default_weights: weights,
    });
    setSaving(false);
    pushToast({
      type: res.ok ? "success" : "error",
      title: res.ok ? "Settings saved" : "Save failed",
      description: res.ok ? "Workspace preferences updated." : res.error,
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>User Profile</CardTitle>
            <CardDescription>Account identity and sign-in details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label htmlFor="set-fullname" className="block text-xs font-semibold text-[#101827]">
                Full name
              </label>
              <input
                id="set-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
              />
            </div>
            <div>
              <label htmlFor="set-email" className="block text-xs font-semibold text-[#101827]">
                Email address
              </label>
              <input
                id="set-email"
                type="email"
                disabled
                value={dataset.profile.email}
                className="mt-1 block w-full rounded-lg border border-[#E2E8F0] bg-[#FAFBFC] px-3 py-2 text-sm text-[#64748B]"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Business Information</CardTitle>
            <CardDescription>Organization metadata used in executive reports</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label htmlFor="set-biz" className="block text-xs font-semibold text-[#101827]">
                Business name
              </label>
              <input
                id="set-biz"
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
              />
            </div>
            <div>
              <label htmlFor="set-ind" className="block text-xs font-semibold text-[#101827]">
                Industry
              </label>
              <input
                id="set-ind"
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
              />
            </div>
            <div>
              <label htmlFor="set-desc" className="block text-xs font-semibold text-[#101827]">
                Description (optional)
              </label>
              <input
                id="set-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Default Preference Weights</CardTitle>
              <CardDescription>
                Baseline weights used on the Dashboard, Customer profiles, and Retention Lab
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  isSumValid
                    ? "bg-[#DCFCE7] text-[#15803D]"
                    : "bg-[#FEE2E2] text-[#B91C1C]"
                }`}
              >
                Sum: {weightSum}%
              </span>
              {!isSumValid && (
                <Button variant="secondary" size="sm" onClick={handleNormalize}>
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  Normalize
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-5">
            {(
              [
                { key: "price", label: "Price (%)" },
                { key: "delivery", label: "Delivery (%)" },
                { key: "availability", label: "Availability (%)" },
                { key: "service", label: "Service (%)" },
                { key: "quality", label: "Quality (%)" },
              ] as const
            ).map((item) => (
              <div key={item.key}>
                <label htmlFor={`set-w-${item.key}`} className="block text-xs font-semibold text-[#101827]">
                  {item.label}
                </label>
                <input
                  id={`set-w-${item.key}`}
                  type="number"
                  min={0}
                  max={100}
                  value={weights[item.key]}
                  onChange={(e) =>
                    setWeights((prev) => ({
                      ...prev,
                      [item.key]: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                    }))
                  }
                  className="mt-1 block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101827]"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" loading={saving} disabled={!isSumValid}>
              <Save className="h-4 w-4" aria-hidden="true" />
              Save All Settings
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

export default function SettingsPage() {
  const {
    dataset,
    env,
    loading,
    error,
    refresh,
    updateSettings,
    loadDemoData,
    removeDemoData,
  } = useWorkspace();
  const { pushToast } = useToast();

  const [seedingDemo, setSeedingDemo] = React.useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = React.useState(false);
  const [resettingDemo, setResettingDemo] = React.useState(false);

  if (loading) return <WorkspaceLoadingSkeleton />;
  if (error || !dataset) {
    return (
      <WorkspaceErrorState
        error={error || "Workspace unavailable"}
        onRetry={refresh}
      />
    );
  }

  const hasDemo =
    dataset.customers.some((c) => c.is_demo) || dataset.brands.some((b) => b.is_demo);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Settings"
        subtitle="Manage your profile, business workspace details, default preference weights, and demonstration dataset."
      />

      <SettingsForm
        key={`${dataset.business.updated_at}-${dataset.profile.updated_at}`}
        dataset={dataset}
        updateSettings={updateSettings}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Demonstration Data Management</CardTitle>
            <CardDescription>
              Load or remove synthetic sample customers (15) and fictional competitor brands (4)
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#40536A]">
              Status:{" "}
              <strong>{hasDemo ? "Synthetic demo data present" : "No demo data loaded"}</strong>
            </div>
            <div className="flex gap-2">
              {!hasDemo && (
                <Button
                  variant="teal"
                  size="sm"
                  loading={seedingDemo}
                  onClick={async () => {
                    setSeedingDemo(true);
                    const res = await loadDemoData();
                    setSeedingDemo(false);
                    pushToast({
                      type: res.ok ? "success" : "info",
                      title: res.ok ? "Demo data loaded" : "Notice",
                      description: res.message,
                    });
                  }}
                >
                  <DatabaseZap className="h-4 w-4" aria-hidden="true" />
                  Load Demo Data
                </Button>
              )}
              {hasDemo && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmResetOpen(true)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Remove Demo Data
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Integration Readiness</CardTitle>
            <CardDescription>
              Server-side integration status (secret keys are never exposed in client UI)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {[
              {
                name: "Supabase Auth & PostgreSQL",
                ok: env.supabaseConfigured,
                note: env.supabaseConfigured
                  ? "Connected"
                  : "Unconfigured (Local Browser Preview active)",
              },
              {
                name: "Gemini AI Narrative Engine",
                ok: env.geminiConfigured,
                note: env.geminiConfigured
                  ? "Server API key detected"
                  : "Using deterministic narrative fallback",
              },
              {
                name: "Supabase Email OTP (Gmail SMTP)",
                ok: env.supabaseConfigured,
                note: env.supabaseConfigured
                  ? "Managed via Supabase Auth & Gmail SMTP"
                  : "Unconfigured (Local Browser Preview active)",
              },
            ].map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-lg border border-[#EDF1F5] bg-[#FAFBFC] px-3 py-2"
              >
                <span className="font-medium text-[#101827]">{item.name}</span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    item.ok ? "text-[#15803D]" : "text-[#64748B]"
                  }`}
                >
                  {item.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {item.note}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={async () => {
          setResettingDemo(true);
          const res = await removeDemoData();
          setResettingDemo(false);
          setConfirmResetOpen(false);
          pushToast({
            type: res.ok ? "success" : "error",
            title: res.ok ? "Demo data removed" : "Removal failed",
            description: res.message,
          });
        }}
        title="Remove synthetic demonstration data?"
        message="This will remove all synthetic demo customers, brands, analyses, scenarios, and reports from your workspace while preserving any records you created manually."
        confirmLabel="Remove Demo Data"
        loading={resettingDemo}
      />
    </div>
  );
}
