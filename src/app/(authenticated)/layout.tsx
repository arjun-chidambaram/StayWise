import { Suspense } from "react";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { AppShell } from "@/components/layout/app-shell";
import { WorkspaceLoadingSkeleton } from "@/components/layout/page-header";

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <WorkspaceProvider>
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#E9EEF3] p-6 sm:p-8">
            <WorkspaceLoadingSkeleton />
          </div>
        }
      >
        <AppShell>{children}</AppShell>
      </Suspense>
    </WorkspaceProvider>
  );
}
