"use client";

import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";

const emptySubscribe = () => () => {};

export function ChartContainer({
  label,
  summary,
  height = 260,
  children,
}: {
  label: string;
  summary: string;
  height?: number;
  children: React.ReactNode;
}) {
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  return (
    <figure aria-label={label} className="w-full">
      <div style={{ width: "100%", height }}>
        {mounted ? (
          children
        ) : (
          <Skeleton className="h-full w-full rounded-lg" />
        )}
      </div>
      <figcaption className="mt-2 text-[11px] text-[#64748B]">{summary}</figcaption>
    </figure>
  );
}
