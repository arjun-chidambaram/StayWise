import { AlertOctagon, AlertTriangle, ShieldCheck } from "lucide-react";
import type { RiskCategory } from "@/types/staywise";
import { cn } from "@/lib/utils";

interface RiskBadgeProps {
  category: RiskCategory;
  score?: number;
  showScore?: boolean;
  className?: string;
}

export function RiskBadge({
  category,
  score,
  showScore = false,
  className,
}: RiskBadgeProps) {
  const config = {
    low: {
      label: "Low Risk",
      classes: "bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]",
      Icon: ShieldCheck,
    },
    medium: {
      label: "Medium Risk",
      classes: "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]",
      Icon: AlertTriangle,
    },
    high: {
      label: "High Risk",
      classes: "bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]",
      Icon: AlertOctagon,
    },
  }[category];

  const { Icon } = config;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        config.classes,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
      {showScore && score !== undefined && (
        <span className="font-mono text-[11px] opacity-85">({score})</span>
      )}
    </span>
  );
}
