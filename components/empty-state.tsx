import { HelixMark } from "@/components/helix-logo";
import type { EmptyStateProps } from "@/lib/types/admin";

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#e8e8e5] bg-white px-6 py-10 text-center">
      <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-ink text-white">
        <HelixMark className="h-5 w-5" />
      </div>
      <div className="mt-4 text-sm font-semibold text-[#0b0b0c]">{title}</div>
      <p className="mt-2 max-w-md text-sm leading-6 text-[#55555b]">
        {description}
      </p>
    </div>
  );
}
