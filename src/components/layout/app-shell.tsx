"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  DatabaseZap,
  FileSpreadsheet,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { RelativeDate } from "@/components/ui/relative-date";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/competitors", label: "Competitors", icon: Building2 },
  { href: "/data-input", label: "Data Input", icon: FileSpreadsheet },
  { href: "/analysis", label: "AI Analysis", icon: Sparkles },
  { href: "/retention-lab", label: "Retention Lab", icon: FlaskConical },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { dataset, loadDemoData } = useWorkspace();
  const { pushToast } = useToast();

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [seedingDemo, setSeedingDemo] = React.useState(false);

  const currentNav =
    NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) || NAV_ITEMS[0];

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      document.cookie = "staywise_preview_mode=; path=/; max-age=0";
      try {
        localStorage.removeItem("staywise_preview_dataset_v1");
      } catch {
        // Ignore storage errors
      }
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      router.replace("/login");
      router.refresh();
    } catch {
      pushToast({
        type: "error",
        title: "Sign out failed",
        description: "Please try again.",
      });
    } finally {
      setSigningOut(false);
    }
  };

  const handleQuickDemoLoad = async () => {
    setSeedingDemo(true);
    const res = await loadDemoData();
    setSeedingDemo(false);
    pushToast({
      type: res.ok ? "success" : "info",
      title: res.ok ? "Demo Dataset Ready" : "Demo Data Notice",
      description: res.message,
    });
  };

  const hasDemoRecords = Boolean(
    dataset?.customers.some((c) => c.is_demo) || dataset?.brands.some((b) => b.is_demo)
  );

  return (
    <div className="min-h-screen bg-[#E9EEF3] text-[#101827] flex">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-md bg-[#26364A] px-3 py-2 text-sm font-medium text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen bg-[#26364A] text-white transition-[width] duration-200 border-r border-[#1E2B3C] shrink-0 ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 overflow-hidden rounded-md py-1"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#168C83] text-white shadow-xs">
              <Shield className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block text-sm font-bold tracking-wider text-white">
                  STAYWISE
                </span>
                <span className="block truncate text-[10px] tracking-wide text-[#CBD5E1]">
                  Retention Intelligence
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-md p-1.5 text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                    className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[#40536A] text-white shadow-xs border-l-4 border-[#168C83] pl-2"
                        : "text-[#CBD5E1] hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon
                      className={`h-4.5 w-4.5 shrink-0 ${
                        active ? "text-[#5EEAD4]" : "text-[#94A3B8] group-hover:text-white"
                      }`}
                      aria-hidden="true"
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-white/10 p-3">
          {!collapsed && dataset && (
            <div className="mb-3 rounded-lg bg-white/5 px-3 py-2.5">
              <p className="truncate text-xs font-semibold text-white">
                {dataset.business.name}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#CBD5E1]">
                {dataset.profile.full_name}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>{signingOut ? "Signing out..." : "Sign out"}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#101827]/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#26364A] text-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#168C83]">
                  <Shield className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold tracking-wider">STAYWISE</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-2 text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Mobile Primary" className="flex-1 overflow-y-auto px-3 py-4">
              <ul className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${
                          active
                            ? "bg-[#40536A] text-white border-l-4 border-[#168C83] pl-2"
                            : "text-[#CBD5E1] hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <div className="border-t border-white/10 p-3">
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{signingOut ? "Signing out..." : "Sign out"}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Preview or Synthetic Data Transparency Banner */}
        {dataset?.isOfflineDemoMode && (
          <div className="no-print border-b border-[#FDE68A] bg-[#FEF3C7] px-4 py-2 text-xs text-[#92400E] sm:px-6">
            <strong>Local Browser Preview Mode:</strong> Supabase credentials are not configured in{" "}
            <code className="font-mono">.env.local</code>. Changes persist in this browser session only.
          </div>
        )}

        <header
          data-app-header="true"
          className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#D8E0E8] bg-white px-4 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#D8E0E8] text-[#26364A] hover:bg-[#E9EEF3] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#101827]">
                {currentNav.label}
              </p>
              <p className="hidden truncate text-xs text-[#64748B] sm:block">
                {dataset?.business.name || "STAYWISE Workspace"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {dataset && !hasDemoRecords && dataset.customers.length === 0 && (
              <Button
                variant="teal"
                size="sm"
                onClick={handleQuickDemoLoad}
                loading={seedingDemo}
              >
                <DatabaseZap className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Load Demo Data</span>
                <span className="sm:hidden">Demo</span>
              </Button>
            )}

            {hasDemoRecords && (
              <span className="hidden items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-semibold text-[#B45309] md:inline-flex">
                Synthetic Demo Data Active
              </span>
            )}

            {/* Activity Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-expanded={notifOpen}
                aria-label="Workspace notifications and recent activity"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8E0E8] bg-white text-[#40536A] hover:bg-[#FAFBFC] cursor-pointer"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {dataset && dataset.activityLogs.length > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#168C83]"
                  />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#D8E0E8] bg-white p-3 shadow-lg z-40">
                  <div className="flex items-center justify-between border-b border-[#EDF1F5] pb-2">
                    <span className="text-xs font-semibold text-[#101827]">
                      Recent Workspace Activity
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-[#64748B] hover:text-[#101827] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                    {dataset?.activityLogs.slice(0, 6).map((log) => (
                      <li
                        key={log.id}
                        className="rounded-lg bg-[#FAFBFC] px-2.5 py-2 text-xs"
                      >
                        <p className="font-medium text-[#101827]">{log.summary}</p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          <RelativeDate date={log.created_at} />
                        </p>
                      </li>
                    ))}
                    {(!dataset || dataset.activityLogs.length === 0) && (
                      <li className="py-4 text-center text-xs text-[#64748B]">
                        No activity recorded yet.
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>

            <Link
              href="/settings"
              className="flex items-center gap-2 rounded-lg border border-[#D8E0E8] bg-[#FAFBFC] px-2.5 py-1.5 text-xs font-medium text-[#101827] hover:bg-[#E9EEF3]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#26364A] text-[11px] font-semibold text-white">
                {(dataset?.profile.full_name || "U").slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden max-w-[120px] truncate sm:inline">
                {dataset?.profile.full_name || "Account"}
              </span>
            </Link>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
