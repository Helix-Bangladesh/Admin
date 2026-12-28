import { AdminTableShell } from "@/components/admin-ui";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/**
 * Page-shaped skeletons, every one built from the single `Skeleton` primitive.
 *
 * These exist so a route shows the shape of what is coming rather than a spinner or
 * a blank panel: nothing jumps when the data lands, and the admin can see where the
 * content will be. The geometry is matched to the real components — `PageHeader`,
 * `AdminTableShell`, `StatCard`, `Card` — so the swap is invisible apart from the
 * shimmer. `AdminTableShell` and `Card` are imported outright; the rest is matched
 * by hand.
 *
 * Consumed by all 23 `loading.tsx` routes, which cover the wait for the route itself,
 * before any code has run.
 *
 * `TableRowsSkeleton` is the row shape `TableSkeleton` is built from; it is exported
 * but currently called only from within this file. `ListRowsSkeleton` is used by two
 * routes — activity logs and the inventory ledger.
 *
 * No page imports this module. Pages that wait on their own data fetch still render
 * inline `animate-pulse` blocks instead of the row-level shapes here, so those
 * exports have no consumers outside `loading.tsx` yet.
 */

/** A stack of text lines, the last one short, the way a paragraph actually ends. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <div className="space-y-2">
        {Array.from({ length: lines }).map((_, index) => (
          <Skeleton
            key={index}
            className={index === lines - 1 ? "h-3.5 w-2/3" : "h-3.5 w-full"}
          />
        ))}
      </div>
    </div>
  );
}

/** The `PageHeader`: title, description, and the action button on the right. */
export function PageHeaderSkeleton({ action = true }: { action?: boolean }) {
  return (
    <div className="flex flex-col gap-4 pb-1 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-[28rem] max-w-full" />
      </div>
      {action ? <Skeleton className="h-10 w-32 shrink-0" /> : null}
    </div>
  );
}

type TableSkeletonOptions = {
  rows?: number;
  /** One width class per column, in the table's real order. */
  columns: string[];
  /**
   * Render a 48px square beside two lines of text in the first cell. The list pages
   * that show a thumbnail need this: a single bar would understate the row height,
   * so the whole table would jump on load.
   */
  thumbnail?: boolean;
};

/** Just the `<TableBody>`, for a page that already renders its own header. */
export function TableRowsSkeleton({ rows = 6, columns, thumbnail = false }: TableSkeletonOptions) {
  return (
    <TableBody>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <TableRow key={rowIndex}>
          {columns.map((width, columnIndex) => (
            <TableCell key={columnIndex}>
              {thumbnail && columnIndex === 0 ? (
                <div className="flex items-center gap-3">
                  <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              ) : (
                <Skeleton className={`h-4 ${width}`} />
              )}
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  );
}

/**
 * A whole table, header included, inside the shared `AdminTableShell`.
 *
 * The header cells shimmer rather than showing real labels on purpose: this is used
 * from `loading.tsx`, which does not know which page is about to load, and inventing
 * column names there would be worse than showing none.
 *
 * The list pages render tables from `md` and card lists below it, so the skeleton
 * mirrors that split — otherwise phones show a horizontally scrolling table shape
 * and then a card list once the data lands.
 */
export function TableSkeleton({
  rows = 6,
  columns,
  thumbnail = false,
}: TableSkeletonOptions) {
  return (
    <>
      <AdminTableShell className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((width, index) => (
                <TableHead key={index}>
                  <Skeleton className={`h-3.5 ${width}`} />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableRowsSkeleton rows={rows} columns={columns} thumbnail={thumbnail} />
        </Table>
      </AdminTableShell>

      <div className="space-y-2.5 md:hidden" aria-hidden="true">
        {Array.from({ length: Math.min(rows, 6) }).map((_, index) => (
          <div key={index} className="rounded-2xl border border-[#e8e8e5] bg-white p-4">
            <div className="flex items-center gap-3">
              {thumbnail ? <Skeleton className="h-12 w-12 shrink-0 rounded-xl" /> : null}
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-8 w-24 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** The metric row on the dashboard and the inventory summary. */
export function StatGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 min-[430px]:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index}>
          <CardContent className="p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-8 w-20" />
            <Skeleton className="mt-2 h-3 w-28" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** Free-standing rows of cards — the audit feeds, which are a list rather than a table. */
export function ListRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="rounded-2xl border border-[#e8e8e5] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-3 w-36" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Labelled fields inside a card — the shape of a form or a settings panel. */
export function FormSkeleton({
  fields = 6,
  columns = 1,
}: {
  fields?: number;
  columns?: 1 | 2;
}) {
  return (
    <Card>
      <CardContent className={columns === 2 ? "grid gap-5 p-5 sm:grid-cols-2" : "grid gap-5 p-5"}>
        {Array.from({ length: fields }).map((_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
