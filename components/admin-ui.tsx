import type { ReactNode, SelectHTMLAttributes } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AdminPageProps = {
  children: ReactNode;
  className?: string;
};

export function AdminPage({ children, className }: AdminPageProps) {
  return (
    <div className={cn("mx-auto w-full max-w-[1480px] space-y-5 text-ink sm:space-y-6", className)}>
      {children}
    </div>
  );
}

export function AdminFilterBar({ children, className }: AdminPageProps) {
  return (
    <div className={cn("admin-glass rounded-[26px] p-4 sm:p-5", className)}>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{children}</div>
    </div>
  );
}

export function AdminField({ label, children, className }: AdminPageProps & { label: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      <label className="text-sm font-medium text-ink">{label}</label>
      {children}
    </div>
  );
}

export function AdminSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn("admin-field flex h-11 w-full px-3.5 py-2 text-sm sm:h-10", className)}
      {...props}
    />
  );
}

export function AdminAlert({
  title,
  children,
  tone = "danger",
  className,
}: {
  title?: string;
  children: ReactNode;
  tone?: "danger" | "warning" | "success" | "info";
  className?: string;
}) {
  const styles = {
    danger: "border-danger-border bg-accent-pale text-accent-dark",
    warning: "border-warning-border bg-warning-soft text-warning",
    success: "border-success-border bg-success-soft text-success",
    info: "border-info-border bg-info-soft text-info",
  }[tone];
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;

  return (
    <div className={cn("flex items-start gap-3 rounded-2xl border px-4 py-4 text-sm", styles, className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">
        {title ? <div className="font-semibold">{title}</div> : null}
        <div className={cn(title && "mt-1", "leading-6 text-ink-soft")}>{children}</div>
      </div>
    </div>
  );
}

export function AdminPagination({
  page,
  totalPages,
  onPrevious,
  onNext,
}: {
  page: number;
  totalPages: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-ink-soft">
        Page {page} of {totalPages}
      </p>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" onClick={onPrevious} disabled={page <= 1}>
          Previous
        </Button>
        <Button type="button" variant="outline" onClick={onNext} disabled={page >= totalPages}>
          Next
        </Button>
      </div>
    </div>
  );
}

export function AdminTableShell({ children, className }: AdminPageProps) {
  return (
    <div className={cn("admin-glass overflow-hidden rounded-[26px]", className)}>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function AdminMobileList({ children, className }: AdminPageProps) {
  return <div className={cn("divide-y divide-line md:hidden", className)}>{children}</div>;
}

export function AdminMobileRow({ children, className }: AdminPageProps) {
  return <div className={cn("px-4 py-4 sm:px-5", className)}>{children}</div>;
}
