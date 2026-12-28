import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

type ButtonVariant = "default" | "secondary" | "ghost" | "outline" | "destructive";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: ButtonVariant;
  size?: "default" | "sm";
}

const variantClasses: Record<ButtonVariant, string> = {
  default:
    "bg-primary text-white shadow-[0_6px_18px_-8px_rgba(229,22,29,0.5)] hover:bg-[#b90f15] focus-visible:ring-primary",
  secondary:
    "border border-border bg-white text-ink hover:border-ink/20 hover:bg-surface-warm focus-visible:ring-primary",
  ghost:
    "bg-transparent text-ink hover:bg-accent-pale hover:text-accent-dark focus-visible:ring-primary",
  outline:
    "border border-border bg-white text-ink hover:border-ink/20 hover:bg-surface-warm focus-visible:ring-primary",
  destructive:
    "bg-[#970d12] text-white shadow-sm hover:bg-[#7c0d11] focus-visible:ring-[#970d12]",
};

const sizeClasses = {
  // Phones get a 44px-class touch target; pointers get the compact density.
  default: "h-11 px-4 py-2 sm:h-10",
  sm: "h-10 px-3 text-sm sm:h-9",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-[12px] border border-transparent text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
