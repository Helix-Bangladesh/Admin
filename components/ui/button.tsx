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
  default: "admin-btn--primary",
  secondary: "admin-btn--secondary",
  ghost: "admin-btn--ghost",
  outline: "admin-btn--outline",
  destructive: "admin-btn--destructive",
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
          "admin-btn inline-flex items-center justify-center gap-2 text-sm focus-visible:outline-none disabled:pointer-events-none",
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
