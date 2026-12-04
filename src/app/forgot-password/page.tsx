import Link from "next/link";
import { Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Passwordless Sign-In"
      subtitle="STAYWISE uses 6-digit email verification codes—no password is required."
    >
      <div className="space-y-4 text-sm text-[#40536A]">
        <div className="flex items-start gap-3 rounded-xl border border-[#D8E0E8] bg-[#FAFBFC] p-4 text-xs">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#168C83]" aria-hidden="true" />
          <p className="leading-relaxed">
            To access your workspace, enter your registered work email on the Sign In page
            and verify with the 6-digit code sent to your inbox.
          </p>
        </div>

        <Link
          href="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#40536A] px-4 text-sm font-semibold text-white hover:bg-[#26364A]"
        >
          Continue to Sign In
        </Link>
      </div>
    </AuthShell>
  );
}
