import { cn } from "@/lib/utils";

const STATUS_CLASSES: Record<string, string> = {
  Active: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Available: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Expired: "border-zinc-200 bg-zinc-100 text-zinc-600",
  Inactive: "border-zinc-200 bg-zinc-100 text-zinc-600",
  "Pending Verification": "border-amber-200 bg-amber-50 text-amber-800",
  "Under Review": "border-orange-200 bg-orange-50 text-orange-800",
  Suspended: "border-amber-200 bg-amber-50 text-amber-800",
  Revoked: "border-rose-200 bg-rose-50 text-rose-800",
  Invalid: "border-rose-200 bg-rose-50 text-rose-800",
  Registered: "border-sky-200 bg-sky-50 text-sky-800",
  "Not Registered": "border-zinc-200 bg-zinc-100 text-zinc-600",
};

export function CubexoStatusBadge({ label, className }: { label: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em]",
        STATUS_CLASSES[label] ?? "border-line bg-surface text-ink-soft",
        className,
      )}
    >
      {label}
    </span>
  );
}
