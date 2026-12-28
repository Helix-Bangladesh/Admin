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
      ? "bg-[#fef3f3] text-[#b90f15]"
      : variant === "secondary"
        ? "bg-[#e6f4ec] text-[#178046]"
        : "border border-[#e8e8e5] bg-white text-[#55555b]";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium",
        variantClass,
        className,
      )}
      {...props}
    />
  );
}
