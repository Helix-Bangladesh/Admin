import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getStatusChipClass } from "@/lib/status-colors";

export function StatusBadge({ label }: { label: string }) {
  const className = getStatusChipClass(label);

  return (
    <Badge className={cn("px-2.5 py-1 text-[11px] font-semibold uppercase", className)}>
      {label}
    </Badge>
  );
}

/**
 * Retained as an alias of `getStatusChipClass`.
 *
 * The palette and its word rules moved to `lib/status-colors` so this badge and the status
 * dropdown cannot disagree about what colour a status is. They used to: this file gave
 * `shipped` the same blue as `processing` while the dashboard gave it its own purple.
 * Re-exported rather than deleted so any existing import keeps working.
 */
export const getStatusBadgeClass = getStatusChipClass;
