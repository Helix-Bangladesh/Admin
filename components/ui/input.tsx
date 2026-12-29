import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn("admin-field flex h-11 w-full px-3.5 py-2 text-sm sm:h-10", className)}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";
