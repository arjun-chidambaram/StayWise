import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  ArrowRight,
  BarChart3,
  FlaskConical,
  Shield,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function HeaderAuthNav() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const userResult = supabase ? await supabase.auth.getUser() : null;
  const isLoggedIn = Boolean(userResult?.data?.user);

  return isLoggedIn ? (
    <Link
      href="/dashboard"
      className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#40536A] px-4 text-sm font-medium text-white hover:bg-[#26364A]"
    >
      Open Dashboard
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  ) : (
    <>
      <Link
        href="/login"
        className="inline-flex h-9 sm:h-10 shrink-0 items-center whitespace-nowrap rounded-lg border border-[#D8E0E8] bg-white px-2.5 sm:px-4 text-xs sm:text-sm font-medium text-[#101827] hover:bg-[#E9EEF3]"
      >
        Sign in
      </Link>
      <Link
        href="/signup"
        className="inline-flex h-9 sm:h-10 shrink-0 items-center whitespace-nowrap rounded-lg bg-[#40536A] px-2.5 sm:px-4 text-xs sm:text-sm font-medium text-white hover:bg-[#26364A]"
      >
        Create workspace
      </Link>
    </>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FAFBFC] text-[#101827] flex flex-col">
      <header className="border-b border-[#D8E0E8] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#26364A] text-white">
              <Shield className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
            </span>
            <span className="text-sm sm:text-base font-bold tracking-wider text-[#26364A]">
              STAYWISE
            </span>
          </Link>

          <nav aria-label="Public navigation" className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Suspense
              fallback={
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center rounded-lg border border-[#D8E0E8] bg-white px-4 text-sm font-medium text-[#101827]"
                >
                  Sign in
                </Link>
              }
            >
              <HeaderAuthNav />
            </Suspense>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b border-[#D8E0E8] bg-gradient-to-b from-white to-[#E9EEF3]/55 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-3 py-1 text-xs font-semibold text-[#168C83]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Customer Retention &amp; Agentic Commerce Intelligence
              </span>
              <h1 className="mt-5 text-3xl font-bold tracking-tight text-[#101827] sm:text-5xl">
                Why They Leave. What Makes Them Stay.
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[#40536A] sm:text-lg">
                STAYWISE combines deterministic customer-brand preference modeling, transparent
                switching-risk indicators, AI shopping-agent simulations, and interactive
                what-if scenario planning so retention leaders can protect repeat revenue before
                customers switch.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#40536A] px-5 text-sm font-semibold text-white hover:bg-[#26364A]"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#D8E0E8] bg-white px-5 text-sm font-semibold text-[#101827] hover:bg-[#F3F6F9]"
                >
                  Sign in to Workspace
                </Link>
              </div>
            </div>

            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: ShieldCheck,
                  title: "Explainable Switching Risk",
                  desc: "Auditable 0–100 heuristic scoring with clear factor breakdowns and completeness confidence.",
                },
                {
                  icon: Sparkles,
                  title: "AI Agent Simulation",
                  desc: "See how AI shopping assistants rank your brand against rivals across buyer priorities.",
                },
                {
                  icon: FlaskConical,
                  title: "Retention Lab Simulator",
                  desc: "Test delivery, pricing, availability, service, and quality improvements without mutating baseline data.",
                },
                {
                  icon: BarChart3,
                  title: "Executive PDF & CSV Reports",
                  desc: "Generate board-ready reports with methodology notes, charts, and optional email delivery.",
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-xl border border-[#D8E0E8] bg-white p-5 shadow-xs"
                  >
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#E9EEF3] text-[#26364A]">
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <h2 className="mt-3 text-sm font-semibold text-[#101827]">
                      {feat.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#D8E0E8] bg-white py-6 text-center text-xs text-[#64748B]">
        STAYWISE — Refined Executive Retention Intelligence Platform
      </footer>
    </div>
  );
}
