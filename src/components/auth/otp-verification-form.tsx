"use client";

import * as React from "react";
import { ArrowLeft, MailCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface OtpVerificationFormProps {
  email: string;
  submitLabel: string;
  loading: boolean;
  resending: boolean;
  error: string | null;
  infoMessage?: string | null;
  onVerify: (token: string) => Promise<void>;
  onResend: () => Promise<void>;
  onChangeEmail: () => void;
}

export function OtpVerificationForm({
  email,
  submitLabel,
  loading,
  resending,
  error,
  infoMessage,
  onVerify,
  onResend,
  onChangeEmail,
}: OtpVerificationFormProps) {
  const [token, setToken] = React.useState("");
  const [cooldown, setCooldown] = React.useState(30);
  const [localError, setLocalError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleOtpChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 6);
    setToken(digitsOnly);
    if (localError) setLocalError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!/^\d{6}$/.test(token)) {
      setLocalError("Enter the 6-digit verification code sent to your email.");
      return;
    }
    await onVerify(token);
  };

  const handleResendClick = async () => {
    setLocalError(null);
    await onResend();
    setCooldown(30);
  };

  const activeError = localError || error;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] p-3.5 text-xs text-[#40536A]">
        <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#168C83]" aria-hidden="true" />
        <div>
          <p className="font-semibold text-[#101827]">Check your inbox</p>
          <p className="mt-0.5 leading-relaxed">
            We sent a 6-digit verification code to your email (
            <strong className="text-[#101827]">{email}</strong>).
          </p>
        </div>
      </div>

      {infoMessage && (
        <div
          role="status"
          className="rounded-lg border border-[#BBF7D0] bg-[#DCFCE7] px-3.5 py-2.5 text-xs font-medium text-[#15803D]"
        >
          {infoMessage}
        </div>
      )}

      {activeError && (
        <div
          role="alert"
          className="rounded-lg border border-[#FECACA] bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
        >
          {activeError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="otp-code" className="block text-sm font-medium text-[#101827]">
            6-digit verification code
          </label>
          <p id="otp-hint" className="mt-0.5 text-xs text-[#64748B]">
            Enter the 6-digit numeric code from your email.
          </p>
          <input
            id="otp-code"
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            autoFocus
            aria-describedby={activeError ? "otp-hint otp-err" : "otp-hint"}
            aria-invalid={activeError ? "true" : undefined}
            value={token}
            onChange={handleOtpChange}
            placeholder="000000"
            className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-4 py-3 text-center font-mono text-xl font-semibold tracking-[0.45em] text-[#101827]"
          />
          {activeError && <span id="otp-err" className="visually-hidden">{activeError}</span>}
        </div>

        <Button type="submit" variant="teal" className="w-full" size="lg" loading={loading}>
          {submitLabel}
        </Button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF1F5] pt-4 text-xs">
        <button
          type="button"
          onClick={onChangeEmail}
          disabled={loading || resending}
          className="inline-flex items-center gap-1.5 font-medium text-[#40536A] hover:text-[#101827] cursor-pointer disabled:opacity-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Use a different email
        </button>

        <button
          type="button"
          onClick={handleResendClick}
          disabled={cooldown > 0 || resending || loading}
          className="inline-flex items-center gap-1.5 font-semibold text-[#168C83] hover:underline cursor-pointer disabled:text-[#64748B] disabled:no-underline disabled:cursor-not-allowed"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} aria-hidden="true" />
          {resending
            ? "Sending code..."
            : cooldown > 0
              ? `Resend code (${cooldown}s)`
              : "Resend 6-digit code"}
        </button>
      </div>
    </div>
  );
}
