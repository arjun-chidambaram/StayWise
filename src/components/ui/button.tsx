import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "teal" | "destructive" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      type = "button",
      children,
      ...props
    },
    ref
  ) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-[#40536A] text-white hover:bg-[#26364A] border border-transparent shadow-xs",
      secondary:
        "bg-white text-[#101827] hover:bg-[#F3F6F9] border border-[#D8E0E8] shadow-xs",
      teal: "bg-[#168C83] text-white hover:bg-[#12736C] border border-transparent shadow-xs",
      destructive:
        "bg-[#B91C1C] text-white hover:bg-[#991B1B] border border-transparent shadow-xs",
      ghost:
        "bg-transparent text-[#40536A] hover:bg-[#E9EEF3] border border-transparent",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "min-h-9 px-3 py-1.5 text-xs font-medium",
      md: "min-h-10 px-4 py-2 text-sm font-medium",
      lg: "min-h-11 px-5 py-2.5 text-sm font-semibold",
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-lg transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {loading && (
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
