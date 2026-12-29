import { HelixMark } from "@/components/helix-logo";
import type { EmptyStateProps } from "@/lib/types/admin";

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-[24px] border border-dashed border-line bg-surface-soft px-6 py-10 text-center">
      <div className="admin-glass admin-glass-tinted flex h-11 w-11 items-center justify-center rounded-[16px] text-accent-dark">
        <HelixMark className="h-5 w-5" />
      </div>
      <div className="mt-4 text-sm font-semibold text-ink">{title}</div>
      <p className="mt-2 max-w-md text-sm leading-6 text-ink-soft">
        {description}
      </p>
    </div>
  );
}
