import Link from "next/link";
import { Shield } from "lucide-react";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#E9EEF3] flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-xl bg-[#26364A] px-4 py-2 text-white shadow-sm"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#168C83]">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-wider">STAYWISE</span>
          </Link>
          <p className="mt-2 text-xs font-medium tracking-wide text-[#40536A]">
            Why They Leave. What Makes Them Stay.
          </p>
        </div>

        <main className="rounded-2xl border border-[#D8E0E8] bg-white p-6 sm:p-8 shadow-sm">
          <h1 className="text-xl font-bold tracking-tight text-[#101827]">{title}</h1>
          <p className="mt-1 text-sm text-[#64748B]">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
