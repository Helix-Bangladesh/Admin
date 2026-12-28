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
    <div className={cn("mx-auto w-full max-w-[1480px] space-y-5 text-[#0b0b0c] sm:space-y-6", className)}>
      {children}
    </div>
  );
}

export function AdminFilterBar({ children, className }: AdminPageProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#e8e8e5] bg-white p-4 shadow-[0_2px_10px_rgba(40,30,25,0.03)] sm:p-5",
        className,
      )}
    >
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{children}</div>
    </div>
  );
}

export function AdminField({ label, children, className }: AdminPageProps & { label: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      <label className="text-sm font-medium text-[#0b0b0c]">{label}</label>
      {children}
    </div>
  );
}

export function AdminSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "flex h-10 w-full rounded-md border border-[#e8e8e5] bg-white px-3 py-2 text-sm text-[#0b0b0c] shadow-sm outline-none transition-colors focus:border-[#e5161d] focus:ring-2 focus:ring-[#e5161d]/20 disabled:cursor-not-allowed disabled:bg-[#f4f4f2] disabled:opacity-70",
        className,
      )}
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
    danger: "border-[#f9c9cb] bg-[#fef3f3] text-[#b90f15]",
    warning: "border-[#eadfc8] bg-[#fff3df] text-[#b76e00]",
    success: "border-[#cde9d9] bg-[#e6f4ec] text-[#178046]",
    info: "border-[#dbe8fd] bg-[#edf4fc] text-[#2f6bff]",
  }[tone];
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;

  return (
    <div className={cn("flex items-start gap-3 rounded-2xl border px-4 py-4 text-sm", styles, className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">
        {title ? <div className="font-semibold">{title}</div> : null}
        <div className={cn(title && "mt-1", "leading-6 text-[#55555b]")}>{children}</div>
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
    <div className="flex flex-col gap-3 border-t border-[#e8e8e5] pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-[#55555b]">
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
    <div className={cn("overflow-hidden rounded-2xl border border-[#e8e8e5] bg-white", className)}>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function AdminMobileList({ children, className }: AdminPageProps) {
  return <div className={cn("divide-y divide-[#e8e8e5] md:hidden", className)}>{children}</div>;
}

export function AdminMobileRow({ children, className }: AdminPageProps) {
  return <div className={cn("px-4 py-4 sm:px-5", className)}>{children}</div>;
}
