import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "secondary" | "outline";

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  const variantClass =
    variant === "default"
      ? "bg-accent-pale text-accent-dark"
      : variant === "secondary"
        ? "bg-success-soft text-success"
        : "border border-line bg-surface text-ink-soft";

  return (
    <span
      className={cn(
        "admin-chip inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium",
        variantClass,
        className,
      )}
      {...props}
    />
  );
}
