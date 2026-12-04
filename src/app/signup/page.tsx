"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { OtpVerificationForm } from "@/components/auth/otp-verification-form";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  formatOtpRequestError,
  formatOtpVerifyError,
  generateEphemeralSignupPassword,
} from "@/lib/auth/otp";

export default function SignupPage() {
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();

  const [fullName, setFullName] = React.useState("");
  const [businessName, setBusinessName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [step, setStep] = React.useState<"details" | "verify">("details");

  const [sendingOtp, setSendingOtp] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [infoMessage, setInfoMessage] = React.useState<string | null>(null);

  const sendSignupOtp = async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      return { ok: false, error: "Supabase client is unavailable." };
    }

    const cleanEmail = email.trim();
    try {
      const { data, error: otpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password: generateEphemeralSignupPassword(),
        options: {
          data: {
            full_name: fullName.trim(),
            business_name: businessName.trim(),
          },
        },
      });

      if (otpErr) {
        return {
          ok: false,
          error: formatOtpRequestError(otpErr.message, "signup", cleanEmail),
        };
      }

      // When email confirmation is enabled, Supabase returns an obfuscated user
      // with empty identities if the email is already registered and confirmed.
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        return {
          ok: false,
          error: `An account with ${cleanEmail} already exists. Please sign in to receive a 6-digit login code.`,
        };
      }

      if (data.session) {
        return {
          ok: false,
          error:
            "Email OTP verification is required before creating a workspace. Enable Confirm Email in Supabase Auth settings.",
        };
      }

      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: formatOtpRequestError(
          err instanceof Error ? err.message : "Network error",
          "signup",
          cleanEmail
        ),
      };
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!fullName.trim() || !businessName.trim() || !email.trim()) {
      setError("Please enter your full name, business name, and work email.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    if (!supabaseReady) {
      setError(
        "Supabase credentials are not configured yet. Configure .env.local or open Local Browser Preview from the Sign In page."
      );
      return;
    }

    setSendingOtp(true);
    const res = await sendSignupOtp();
    setSendingOtp(false);

    if (!res.ok) {
      setError(
        `Unable to send verification code: ${res.error || "Email delivery failed."}`
      );
      return;
    }

    setStep("verify");
  };

  const handleVerifyOtp = async (token: string) => {
    setError(null);
    setInfoMessage(null);

    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    setVerifying(true);
    try {
      const { data, error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type: "signup",
      });

      if (verifyErr || !data.session) {
        setVerifying(false);
        setError(formatOtpVerifyError(verifyErr?.message || ""));
        return;
      }

      // Create profile and workspace ONLY after successful OTP verification
      const initRes = await fetch("/api/auth/initialize-workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          business_name: businessName.trim(),
        }),
      });

      if (!initRes.ok) {
        const initBody = await initRes.json().catch(() => ({}));
        setVerifying(false);
        setError(
          initBody.error ||
            "Email verified, but workspace initialization failed. Please check database migrations."
        );
        return;
      }

      document.cookie = "staywise_preview_mode=; path=/; max-age=0";
      try {
        localStorage.removeItem("staywise_preview_dataset_v1");
      } catch {
        // Ignore storage errors
      }

      setVerifying(false);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setVerifying(false);
      setError(
        formatOtpVerifyError(err instanceof Error ? err.message : "Network error")
      );
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setInfoMessage(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase client is unavailable.");
      return;
    }

    const cleanEmail = email.trim();
    setResending(true);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: cleanEmail,
      });
      setResending(false);

      if (resendErr) {
        setError(formatOtpRequestError(resendErr.message, "signup", cleanEmail));
        return;
      }
      setInfoMessage(`A new 6-digit verification code was sent to ${cleanEmail}.`);
    } catch (err) {
      setResending(false);
      setError(
        formatOtpRequestError(
          err instanceof Error ? err.message : "Network error",
          "signup",
          cleanEmail
        )
      );
    }
  };

  return (
    <AuthShell
      title={step === "details" ? "Create your workspace" : "Verify your email"}
      subtitle={
        step === "details"
          ? "Enter your details and we will email a 6-digit verification code—no password required."
          : "Enter the 6-digit code to finish creating your STAYWISE workspace."
      }
    >
      {step === "details" ? (
        <>
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-[#FECACA] bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="signup-name"
                className="block text-sm font-medium text-[#101827]"
              >
                Full name
              </label>
              <input
                id="signup-name"
                name="full_name"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jordan Mercer"
                className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-base text-[#101827] sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="signup-business"
                className="block text-sm font-medium text-[#101827]"
              >
                Business or organization name
              </label>
              <input
                id="signup-business"
                name="business_name"
                type="text"
                required
                autoComplete="organization"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Northstar Commerce"
                className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-base text-[#101827] sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="block text-sm font-medium text-[#101827]"
              >
                Work email
              </label>
              <input
                id="signup-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan@northstar.com"
                className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-base text-[#101827] sm:text-sm"
              />
            </div>

            <Button type="submit" className="w-full" size="lg" loading={sendingOtp}>
              <Mail className="h-4 w-4" aria-hidden="true" />
              Send 6-digit verification code
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-[#64748B]">
            Already have a workspace?{" "}
            <Link href="/login" className="font-semibold text-[#26364A] hover:underline">
              Sign in
            </Link>
          </p>
        </>
      ) : (
        <OtpVerificationForm
          email={email.trim()}
          submitLabel="Verify & Create Workspace"
          loading={verifying}
          resending={resending}
          error={error}
          infoMessage={infoMessage}
          onVerify={handleVerifyOtp}
          onResend={handleResendOtp}
          onChangeEmail={() => {
            setError(null);
            setInfoMessage(null);
            setStep("details");
          }}
        />
      )}
    </AuthShell>
  );
}
