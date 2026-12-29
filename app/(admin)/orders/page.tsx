"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import {
  AdminAlert,
  AdminField,
  AdminFilterBar,
  AdminMobileList,
  AdminMobileRow,
  AdminPage,
  AdminPagination,
  AdminSelect,
  AdminTableShell,
} from "@/components/admin-ui";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { StatusSelect, type StatusSelectOption } from "@/components/status-select";
import { ORDER_STATUS_STYLES } from "@/lib/status-colors";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useOrders } from "@/hooks/use-orders";
import { ORDER_STATUSES, PAYMENT_STATUSES, type Order } from "@/lib/types/order";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

function formatCurrency(amount: number) {
  return `BDT ${amount.toLocaleString("en-US")}`;
}

function formatDate(value?: string) {
  if (!value) {
    return "-";
  }

  return new Date(value).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function titleCase(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * The order-status filter entries.
 *
 * `tone: null` on the "All" row is deliberate: it is not a status, so giving it a status
 * colour would imply it is one. Everything else takes its tone from the shared palette by
 * label, which is why no colours are written here.
 */
const ORDER_STATUS_FILTER_OPTIONS: StatusSelectOption[] = [
  { value: "", label: "All statuses", tone: null },
  ...ORDER_STATUSES.map((status) => ({
    value: status,
    label: ORDER_STATUS_STYLES[status].label,
  })),
];

function getItemPreview(order: Order) {
  if (!order.items.length) {
    return "No items";
  }

  const preview = order.items
    .slice(0, 2)
    .map((item) => `${item.title} x${item.quantity}`)
    .join(", ");

  return order.items.length > 2 ? `${preview} +${order.items.length - 2} more` : preview;
}

function OrdersTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 5 }).map((_, index) => (
        <TableRow key={index}>
          <TableCell><div className="h-4 w-32 admin-skeleton rounded" /></TableCell>
          <TableCell>
            <div className="space-y-2">
              <div className="h-4 w-40 admin-skeleton rounded" />
              <div className="h-3 w-48 admin-skeleton rounded" />
            </div>
          </TableCell>
          <TableCell><div className="h-4 w-28 admin-skeleton rounded" /></TableCell>
          <TableCell><div className="h-4 w-44 admin-skeleton rounded" /></TableCell>
          <TableCell><div className="h-4 w-24 admin-skeleton rounded" /></TableCell>
          <TableCell><div className="h-6 w-20 admin-skeleton rounded-full" /></TableCell>
          <TableCell><div className="h-6 w-24 admin-skeleton rounded-full" /></TableCell>
          <TableCell><div className="h-8 w-20 admin-skeleton rounded-md" /></TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
}

export default function OrdersPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<"" | (typeof ORDER_STATUSES)[number]>("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<"" | (typeof PAYMENT_STATUSES)[number]>("");
  const [fulfillmentFilter, setFulfillmentFilter] = useState<"" | "regular" | "pre_order">("");
  const [page, setPage] = useState(1);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      orderStatus: orderStatusFilter || undefined,
      paymentStatus: paymentStatusFilter || undefined,
      fulfillment: fulfillmentFilter || undefined,
      page,
      limit: PAGE_SIZE,
    }),
    [debouncedSearch, fulfillmentFilter, orderStatusFilter, page, paymentStatusFilter],
  );

  const { data, isLoading, isFetching, isError, error, refetch } = useOrders(filters);

  const orders = data?.orders ?? [];
  const totalPages = Math.max(data?.totalPages ?? 0, 1);
  const hasOrders = orders.length > 0;
  const isFiltered = Boolean(debouncedSearch || orderStatusFilter || paymentStatusFilter || fulfillmentFilter);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  return (
    <AdminPage>
      <PageHeader
        title="Orders"
        description="Review and manage customer orders."
      />

      <div className="flex flex-wrap gap-2">
        {["", ...ORDER_STATUSES].map((status) => {
          const active = orderStatusFilter === status;
          const label = status ? titleCase(status) : "All";

          return (
            <button
              key={status || "all"}
              type="button"
              onClick={() => {
                setPage(1);
                setOrderStatusFilter(status as typeof orderStatusFilter);
              }}
              className={cn(
                "rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 sm:py-1.5",
                active
                  ? "admin-glass admin-glass-tinted text-accent-dark"
                  : "admin-glass-thin text-ink-soft hover:text-ink",
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      <AdminFilterBar className="xl:[&>div]:grid-cols-4">
        <AdminField label="Search">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Order number, customer, phone, or email"
              className="pl-9"
            />
          </div>
        </AdminField>
        <AdminField label="Order status">
          <StatusSelect
            value={orderStatusFilter}
            options={ORDER_STATUS_FILTER_OPTIONS}
            onChange={(next) => {
              setPage(1);
              setOrderStatusFilter(next as typeof orderStatusFilter);
            }}
          />
        </AdminField>
        <AdminField label="Payment status">
          <AdminSelect
            value={paymentStatusFilter}
            onChange={(event) => {
              setPage(1);
              setPaymentStatusFilter(event.target.value as typeof paymentStatusFilter);
            }}
          >
            <option value="">All payment statuses</option>
            {PAYMENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {titleCase(status)}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
        <AdminField label="Fulfillment">
          <AdminSelect
            value={fulfillmentFilter}
            onChange={(event) => {
              setPage(1);
              setFulfillmentFilter(event.target.value as typeof fulfillmentFilter);
            }}
          >
            <option value="">All orders</option>
            <option value="regular">Regular</option>
            <option value="pre_order">Contains Pre-order</option>
          </AdminSelect>
        </AdminField>
      </AdminFilterBar>

      <Card>
        <CardHeader>
          <CardTitle>Order List</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isError ? (
            <AdminAlert title="Unable to load orders" tone="danger">
              {error.message || "The orders API returned an error."}
              <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </AdminAlert>
          ) : isLoading ? (
            <AdminTableShell className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <OrdersTableSkeleton />
              </Table>
            </AdminTableShell>
          ) : hasOrders ? (
            <>
              {isFetching ? <div className="text-xs text-ink-soft">Updating results...</div> : null}
              <AdminTableShell className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-semibold text-ink">{order.orderNumber}</TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="font-semibold text-ink">{order.customer.name}</div>
                            <div className="text-xs text-ink-soft">{order.customer.email ?? order.customer.phone}</div>
                          </div>
                        </TableCell>
                        <TableCell className="text-ink-soft">{formatDate(order.createdAt)}</TableCell>
                        <TableCell className="max-w-[18rem] text-ink-soft">{getItemPreview(order)}</TableCell>
                        <TableCell className="font-semibold text-ink">{formatCurrency(order.totalAmount)}</TableCell>
                        <TableCell><StatusBadge label={order.paymentStatus} /></TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1.5">
                            <StatusBadge label={order.orderStatus} />
                            {order.containsPreOrder ? <StatusBadge label="Pre-order" /> : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/orders/${order.id}`}>View</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </AdminTableShell>

              <AdminMobileList>
                {orders.map((order) => (
                  <AdminMobileRow key={order.id} className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-ink">{order.orderNumber}</div>
                        <div className="mt-2 truncate text-sm font-medium text-ink">{order.customer.name}</div>
                        <div className="mt-1 truncate text-xs text-ink-soft">
                          {order.customer.email ?? order.customer.phone}
                        </div>
                      </div>
                      <StatusBadge label={order.orderStatus} />
                    </div>
                    <div className="text-xs leading-5 text-ink-soft">{getItemPreview(order)}</div>
                    {order.containsPreOrder ? <StatusBadge label="Pre-order" /> : null}
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-sm font-semibold text-ink">{formatCurrency(order.totalAmount)}</div>
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/orders/${order.id}`}>View</Link>
                      </Button>
                    </div>
                  </AdminMobileRow>
                ))}
              </AdminMobileList>

              <AdminPagination
                page={page}
                totalPages={totalPages}
                onPrevious={() => setPage((current) => Math.max(current - 1, 1))}
                onNext={() => setPage((current) => Math.min(current + 1, totalPages))}
              />
            </>
          ) : (
            <EmptyState
              title={isFiltered ? "No matching orders" : "No orders yet"}
              description={
                isFiltered
                  ? "Try changing your search or filters."
                  : "New customer orders will appear here."
              }
            />
          )}
        </CardContent>
      </Card>
    </AdminPage>
  );
}
