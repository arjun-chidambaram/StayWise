"use client";

import * as React from "react";
import { formatDate, formatRelativeDate } from "@/lib/utils";

export function RelativeDate({ date }: { date: string }) {
  const [relative, setRelative] = React.useState<string | null>(null);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => {
      setRelative(formatRelativeDate(date));
    });
    return () => cancelAnimationFrame(id);
  }, [date]);

  return <>{relative ?? formatDate(date)}</>;
}
