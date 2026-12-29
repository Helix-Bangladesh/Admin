import { cn } from "@/lib/utils";

/**
 * The shared liquid-glass skeleton: a soft shimmer that slides across the glass
 * instead of pulsing the whole surface. The shape is always supplied by the caller
 * because a skeleton that guesses its own size moves when content arrives.
 */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("admin-skeleton rounded-md", className)}
      {...props}
      aria-hidden="true"
    />
  );
}
