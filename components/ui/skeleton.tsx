import { cn } from "@/lib/utils";

/**
 * The one shimmer primitive for this app.
 *
 * Every new skeleton routes through this: the `loading.tsx` routes and the composed
 * shapes in `components/skeletons.tsx` are all built from it, so the pulse timing and
 * the colour are defined once rather than restated per page.
 *
 * Not yet a single definition in practice. Eleven older files still hand-roll the
 * same block inline — `animate-pulse rounded bg-[#ebebe8]`, 54 occurrences between
 * them, plus 11 more written with `bg-muted`. They shimmer identically today only
 * because they happen to agree with the values here; a change to the colour below
 * would not reach them. Migrating them to this component is worthwhile but is not
 * done.
 *
 * The shape is always supplied by the caller: a skeleton that guesses its own size
 * is worse than none, because it moves when the real content arrives.
 */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-[#ebebe8]", className)}
      {...props}
      aria-hidden="true"
    />
  );
}
