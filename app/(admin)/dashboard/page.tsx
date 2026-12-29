"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Package,
  RefreshCw,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminDashboardInventoryAttentionItem } from "@/lib/types/admin-dashboard";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types/order";
import { ORDER_STATUS_STYLES } from "@/lib/status-colors";
import { cn } from "@/lib/utils";
import { useDashboardData } from "@/hooks/use-dashboard";

function formatCurrency(amount: number) {
  return `BDT ${amount.toLocaleString("en-US")}`;
}

function formatDate(value?: string) {
  if (!value) {
    return "-";
  }

  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function titleCase(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

type KpiCardConfig = {
  title: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  className: string;
  iconClassName: string;
};

function SectionError({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-danger-border bg-accent-pale px-4 py-4 text-sm text-danger">
      <div className="font-medium">{title}</div>
      <p className="mt-1 text-ink-soft">{message}</p>
      {onRetry ? (
        <Button
          variant="outline"
          type="button"
          className="mt-4 border-danger-border bg-surface text-danger hover:bg-surface-bright"
          onClick={onRetry}
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </Button>
      ) : null}
    </div>
  );
}

function MetricSkeleton() {
  return <div className="h-8 w-24 admin-skeleton rounded-md" />;
}

function KpiCard({ card, loading }: { card: KpiCardConfig; loading: boolean }) {
  const Icon = card.icon;

  return (
    <Card className="admin-hover-lift rounded-[26px]">
      <CardContent className="p-5 sm:p-6">
        <div className={cn("admin-chip flex h-11 w-11 items-center justify-center rounded-[16px]", card.iconClassName)}>
          <Icon className="h-5 w-5" />
        </div>
        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
          {card.title}
        </p>
        <div className="mt-2 text-[22px] font-semibold leading-none tracking-tight text-ink sm:text-[28px] lg:text-3xl">
          {loading ? <MetricSkeleton /> : card.value}
        </div>
        <p className="mt-3 text-xs font-medium text-ink-soft sm:text-[13px]">{card.detail}</p>
      </CardContent>
    </Card>
  );
}

function TableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 5 }).map((_, index) => (
        <TableRow key={index} className="hover:bg-transparent">
          <TableCell>
            <div className="h-4 w-32 admin-skeleton rounded" />
          </TableCell>
          <TableCell>
            <div className="space-y-2">
              <div className="h-4 w-32 admin-skeleton rounded" />
              <div className="h-3 w-44 admin-skeleton rounded" />
            </div>
          </TableCell>
          <TableCell>
            <div className="h-4 w-24 admin-skeleton rounded" />
          </TableCell>
          <TableCell>
            <div className="h-4 w-20 admin-skeleton rounded" />
          </TableCell>
          <TableCell>
            <div className="h-6 w-24 admin-skeleton rounded-full" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
}

function SectionSkeletonRows({ count }: { count: number }) {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex min-h-14 items-center justify-between gap-4 py-3">
          <div className="min-w-0 space-y-2">
            <div className="h-4 w-48 admin-skeleton rounded" />
            <div className="h-3 w-32 admin-skeleton rounded" />
          </div>
          <div className="h-6 w-20 admin-skeleton rounded-full" />
        </div>
      ))}
    </div>
  );
}

function StatusSkeleton() {
  return (
    <div className="divide-y divide-line">
      {ORDER_STATUSES.map((status) => (
        <div key={status} className="flex min-h-11 items-center justify-between gap-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="h-2.5 w-2.5 admin-skeleton rounded-full" />
            <div className="h-4 w-28 admin-skeleton rounded" />
          </div>
          <div className="h-6 w-10 admin-skeleton rounded-full" />
        </div>
      ))}
    </div>
  );
}

function StatusCountBadge({ status, count }: { status: OrderStatus; count: number }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-10 items-center justify-center rounded-full px-2.5 py-1 text-xs font-semibold",
        (ORDER_STATUS_STYLES[status] || ORDER_STATUS_STYLES.pending)?.chip, 
      )}
    >
      {count}
    </span>
  );
}

function OrderStatusPanel({
  counts,
  loading,
  unavailable,
  error,
  onRetry,
}: {
  counts: Record<OrderStatus, number> | null;
  loading: boolean;
  unavailable: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <Card>
      <CardHeader className="border-b-0 p-5 pb-3 sm:p-6 sm:pb-3">
        <CardTitle className="text-base font-semibold text-ink">Order Status</CardTitle>
        <p className="mt-1 text-sm text-ink-soft">Current order distribution</p>
      </CardHeader>
      <CardContent className="p-5 pt-0 sm:p-6 sm:pt-0">
        {unavailable ? (
          <SectionError
            title="Unable to load status overview"
            message={error ?? "The dashboard summary API returned an error."}
            onRetry={onRetry}
          />
        ) : loading && !counts ? (
          <StatusSkeleton />
        ) : (
          <div className="divide-y divide-line">
            {ORDER_STATUSES.map((status) => (
              <div key={status} className="flex min-h-11 items-center justify-between gap-4 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cn("h-2.5 w-2.5 rounded-full", ORDER_STATUS_STYLES[status].dot)} />
                  <span className="truncate text-sm font-medium text-ink">{titleCase(status)}</span>
                </div>
                <StatusCountBadge status={status} count={counts?.[status] ?? 0} />
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function getInventoryStatus(item: AdminDashboardInventoryAttentionItem) {
  if (item.stockStatus === "out_of_stock") {
    return {
      label: "Out of stock",
      className: "bg-accent-pale text-danger",
    };
  }

  return {
    label: `${item.stock} left`,
    className: "bg-warning-soft text-warning",
  };
}

function sortInventoryAttention(
  left: AdminDashboardInventoryAttentionItem,
  right: AdminDashboardInventoryAttentionItem,
) {
  const leftOut = left.stock <= 0 ? 0 : 1;
  const rightOut = right.stock <= 0 ? 0 : 1;

  if (leftOut !== rightOut) {
    return leftOut - rightOut;
  }

  if (left.stock !== right.stock) {
    return left.stock - right.stock;
  }

  return left.title.localeCompare(right.title);
}

function InventoryAttentionPanel({
  items,
  loading,
  unavailable,
  error,
  onRetry,
}: {
  items: AdminDashboardInventoryAttentionItem[];
  loading: boolean;
  unavailable: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const priorityItems = [...items].sort(sortInventoryAttention).slice(0, 5);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 border-b-0 p-5 pb-3 sm:p-6 sm:pb-3">
        <div>
          <CardTitle className="text-base font-semibold text-ink">Inventory Attention</CardTitle>
          <p className="mt-1 text-sm text-ink-soft">Products that need stock review</p>
        </div>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="h-8 shrink-0 px-2 text-accent-dark hover:bg-accent-pale hover:text-accent-dark"
        >
          <Link href="/inventory">
            View Inventory
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="p-5 pt-0 sm:p-6 sm:pt-0">
        {unavailable ? (
          <SectionError
            title="Unable to load inventory attention"
            message={error ?? "The dashboard summary API returned an error."}
            onRetry={onRetry}
          />
        ) : loading && priorityItems.length === 0 ? (
          <SectionSkeletonRows count={5} />
        ) : priorityItems.length > 0 ? (
          <div className="divide-y divide-line">
            {priorityItems.map((item) => {
              const status = getInventoryStatus(item);

              return (
                <div
                  key={`${item.itemType}-${item.id}`}
                  className="flex min-h-14 items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-ink">{item.title}</div>
                    <div className="mt-1 truncate text-xs font-medium text-ink-soft">
                      {item.context} <span className="text-ink-ghost">&middot;</span> {titleCase(item.itemType)}
                    </div>
                  </div>
                  <Badge className={cn("shrink-0 px-2.5 py-1 text-[11px] font-semibold uppercase", status.className)}>
                    {status.label}
                  </Badge>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="Inventory is healthy"
            description="No products or combos are currently in low-stock or out-of-stock status."
          />
        )}
      </CardContent>
    </Card>
  );
}

function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge className={cn("px-2.5 py-1 text-[11px] font-semibold uppercase", ORDER_STATUS_STYLES[status].chip)}>
      {titleCase(status)}
    </Badge>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const dashboard = useDashboardData();
  const loadingSummary = dashboard.summaryQuery.isLoading && !dashboard.hasSummary;

  const recentOrders = dashboard.recentOrders.slice(0, 5);
  const dashboardError = dashboard.dashboardError ?? "Dashboard summary unavailable";
  const kpiCards: KpiCardConfig[] = [
    {
      title: "Total Revenue",
      value: dashboard.totalRevenue == null ? "-" : formatCurrency(dashboard.totalRevenue),
      detail: dashboard.dashboardUnavailable ? dashboardError : "Completed orders",
      icon: Banknote,
      className: "",
      iconClassName: "bg-accent-pale text-primary",
    },
    {
      title: "Total Orders",
      value: dashboard.totalOrders == null ? "-" : String(dashboard.totalOrders),
      detail: dashboard.dashboardUnavailable ? dashboardError : "All orders",
      icon: ShoppingBag,
      className: "",
      iconClassName: "bg-info-soft text-info",
    },
    {
      title: "Total Products",
      value: dashboard.totalProducts == null ? "-" : String(dashboard.totalProducts),
      detail: dashboard.dashboardUnavailable ? dashboardError : "Catalog products",
      icon: Package,
      className: "",
      iconClassName: "bg-surface-warm text-ink",
    },
    {
      title: "Low Stock",
      value: dashboard.lowStockCount == null ? "-" : String(dashboard.lowStockCount),
      detail: dashboard.dashboardUnavailable ? dashboardError : "Needs attention",
      icon: AlertTriangle,
      className: "",
      iconClassName: "bg-warning-soft text-warning",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1480px] space-y-5 text-ink sm:space-y-6">
      <header className="pb-1">
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[32px]">
          Dashboard
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          Store performance and operations at a glance.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-3 min-[430px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {kpiCards.map((card) => (
          <KpiCard key={card.title} card={card} loading={loadingSummary} />
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,0.82fr)_minmax(0,1fr)]">
        <OrderStatusPanel
          counts={dashboard.orderStatusCounts}
          loading={loadingSummary}
          unavailable={dashboard.dashboardUnavailable}
          error={dashboard.orderStatusError}
          onRetry={() => {
            void dashboard.summaryQuery.refetch();
          }}
        />
        <InventoryAttentionPanel
          items={dashboard.inventoryAttention}
          loading={loadingSummary}
          unavailable={dashboard.dashboardUnavailable}
          error={dashboard.inventoryError}
          onRetry={() => {
            void dashboard.summaryQuery.refetch();
          }}
        />
      </section>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 border-b border-line p-5 sm:p-6">
          <div>
            <CardTitle className="text-base font-semibold text-ink">Recent Orders</CardTitle>
            <p className="mt-1 text-sm text-ink-soft">Latest customer orders</p>
          </div>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 px-2 text-accent-dark hover:bg-accent-pale hover:text-accent-dark"
          >
            <Link href="/orders">
              View All
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {dashboard.dashboardUnavailable ? (
            <div className="p-5 sm:p-6">
              <SectionError
                title="Unable to load recent orders"
                message={dashboard.recentOrdersError ?? "The dashboard summary API returned an error."}
                onRetry={() => {
                  void dashboard.summaryQuery.refetch();
                }}
              />
            </div>
          ) : loadingSummary && recentOrders.length === 0 ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-ink-soft">Order</TableHead>
                      <TableHead className="text-ink-soft">Customer</TableHead>
                      <TableHead className="text-ink-soft">Date</TableHead>
                      <TableHead className="text-ink-soft">Total</TableHead>
                      <TableHead className="text-ink-soft">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableSkeleton />
                </Table>
              </div>
              <div className="px-5 py-2 md:hidden">
                <SectionSkeletonRows count={5} />
              </div>
            </>
          ) : recentOrders.length > 0 ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-ink-soft">Order</TableHead>
                      <TableHead className="text-ink-soft">Customer</TableHead>
                      <TableHead className="text-ink-soft">Date</TableHead>
                      <TableHead className="text-ink-soft">Total</TableHead>
                      <TableHead className="text-ink-soft">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentOrders.map((order) => (
                      <TableRow
                        key={order.id}
                        role="link"
                        tabIndex={0}
                        className="cursor-pointer border-line hover:bg-surface-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        onClick={() => router.push(`/orders/${order.id}`)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            router.push(`/orders/${order.id}`);
                          }
                        }}
                      >
                        <TableCell className="font-semibold text-ink">{order.orderNumber}</TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="font-semibold text-ink">{order.customer.name}</div>
                            <div className="text-xs text-ink-soft">
                              {order.customer.email ?? order.customer.phone}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-ink-soft">{formatDate(order.createdAt)}</TableCell>
                        <TableCell className="font-semibold text-ink">
                          {formatCurrency(order.totalAmount)}
                        </TableCell>
                        <TableCell>
                          <OrderStatusBadge status={order.orderStatus} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="divide-y divide-line md:hidden">
                {recentOrders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/orders/${order.id}`}
                    className="block px-5 py-4 transition-colors hover:bg-surface-bright"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-ink">{order.orderNumber}</div>
                        <div className="mt-2 truncate text-sm font-medium text-ink">
                          {order.customer.name}
                        </div>
                        <div className="mt-1 text-xs font-medium text-ink-soft">
                          {formatDate(order.createdAt)} <span className="text-ink-ghost">&middot;</span>{" "}
                          {formatCurrency(order.totalAmount)}
                        </div>
                      </div>
                      <OrderStatusBadge status={order.orderStatus} />
                    </div>
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <div className="p-5 sm:p-6">
              <EmptyState
                title="No orders yet"
                description="Recent orders will appear here once customers start placing orders."
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
