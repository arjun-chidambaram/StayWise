"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Info, Mail, Sparkles } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { OtpVerificationForm } from "@/components/auth/otp-verification-form";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { formatOtpRequestError, formatOtpVerifyError } from "@/lib/auth/otp";

export default function LoginPage() {
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();

  const [email, setEmail] = React.useState("");
  const [step, setStep] = React.useState<"email" | "verify">("email");
  const [sendingOtp, setSendingOtp] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [infoMessage, setInfoMessage] = React.useState<string | null>(null);
  const [touchedEmail, setTouchedEmail] = React.useState(false);

  const emailInvalid =
    touchedEmail && email.trim().length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const sendLoginOtp = async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      return { ok: false, error: "Supabase client is unavailable." };
    }

    const cleanEmail = email.trim();
    try {
      const { error: authErr } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: false,
        },
      });

      if (authErr) {
        return {
          ok: false,
          error: formatOtpRequestError(authErr.message, "login", cleanEmail),
        };
      }

      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: formatOtpRequestError(
          err instanceof Error ? err.message : "Network error",
          "login",
          cleanEmail
        ),
      };
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setTouchedEmail(true);
      setError("Enter a valid email address.");
      return;
    }

    if (!supabaseReady) {
      setError(
        "Supabase credentials are not configured in .env.local. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, or launch the Local Browser Preview below."
      );
      return;
    }

    setSendingOtp(true);
    const res = await sendLoginOtp();
    setSendingOtp(false);

    if (!res.ok) {
      setError(res.error || "Failed to send verification code.");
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
        type: "email",
      });
      setVerifying(false);

      if (verifyErr || !data.session) {
        setError(formatOtpVerifyError(verifyErr?.message || ""));
        return;
      }

      document.cookie = "staywise_preview_mode=; path=/; max-age=0";
      try {
        localStorage.removeItem("staywise_preview_dataset_v1");
      } catch {
        // Ignore storage errors
      }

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
    setResending(true);
    const res = await sendLoginOtp();
    setResending(false);

    if (!res.ok) {
      setError(res.error || "Failed to resend verification code.");
      return;
    }
    setInfoMessage(`A new 6-digit sign-in code was sent to ${email.trim()}.`);
  };

  const handleEnterPreviewMode = () => {
    document.cookie = "staywise_preview_mode=1; path=/; max-age=86400; SameSite=Lax";
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <AuthShell
      title={step === "email" ? "Sign in to STAYWISE" : "Enter sign-in code"}
      subtitle={
        step === "email"
          ? "Passwordless sign-in via a 6-digit verification code sent to your work email."
          : "Verify your 6-digit email code to access your workspace."
      }
    >
      {!supabaseReady && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/70 p-3.5 text-xs text-[#92400E]"
        >
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Supabase Not Configured</p>
              <p className="mt-1 leading-relaxed">
                Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
                <code className="font-mono">.env.local</code> for persistent PostgreSQL
                authentication, or test the full UI right now in local browser preview mode.
              </p>
              <Button
                type="button"
                variant="teal"
                size="sm"
                className="mt-2.5"
                onClick={handleEnterPreviewMode}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Launch Local Browser Preview
              </Button>
            </div>
          </div>
        </div>
      )}

      {step === "email" ? (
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
                htmlFor="login-email"
                className="block text-sm font-medium text-[#101827]"
              >
                Work email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouchedEmail(true)}
                aria-invalid={emailInvalid ? "true" : undefined}
                aria-describedby={emailInvalid ? "login-email-err" : undefined}
                placeholder="you@company.com"
                className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-base text-[#101827] sm:text-sm"
              />
              {emailInvalid && (
                <p id="login-email-err" className="mt-1 text-xs text-[#B91C1C]">
                  Enter a valid email address.
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" size="lg" loading={sendingOtp}>
              <Mail className="h-4 w-4" aria-hidden="true" />
              Send 6-digit code
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-[#64748B]">
            New to STAYWISE?{" "}
            <Link href="/signup" className="font-semibold text-[#26364A] hover:underline">
              Create a business workspace
            </Link>
          </p>
        </>
      ) : (
        <OtpVerificationForm
          email={email.trim()}
          submitLabel="Verify & Sign In"
          loading={verifying}
          resending={resending}
          error={error}
          infoMessage={infoMessage}
          onVerify={handleVerifyOtp}
          onResend={handleResendOtp}
          onChangeEmail={() => {
            setError(null);
            setInfoMessage(null);
            setStep("email");
          }}
        />
      )}
    </AuthShell>
  );
}
