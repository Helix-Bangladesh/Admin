"use client";

import axios from "axios";
import { formatApiError } from "@/lib/api-errors";
import { useState } from "react";
import { useParams } from "next/navigation";
import { Check, Clock } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useOrder, useUpdateOrderStatus } from "@/hooks/use-orders";
import { OrderReturnCard } from "@/components/order-return-card";
import type { Order, OrderStatus } from "@/lib/types/order";
import { StatusSelect, type StatusSelectOption } from "@/components/status-select";
import { ORDER_STATUS_STYLES } from "@/lib/status-colors";
import { allowedNextOrderStatuses, RETURN_LIFECYCLE_STATUSES } from "@/lib/order-status-transitions";

function formatCurrency(amount: number) {
  return `BDT ${amount.toLocaleString("en-US")}`;
}

function formatDate(value?: string) {
  if (!value) {
    return "—";
  }

  return new Date(value).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatArrivalDate(value?: string) {
  if (!value) return "-";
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

function formatShippingZone(value?: string) {
  if (value === "inside_dhaka") return "Inside Dhaka";
  if (value === "dhaka_suburban") return "Dhaka Suburban";
  if (value === "outside_dhaka") return "Outside Dhaka";
  return value ? titleCase(value) : "-";
}

function getStatusVariant(value: string) {
  if (value === "delivered" || value === "paid" || value === "refunded") {
    return "secondary" as const;
  }

  if (value === "cancelled" || value === "failed") {
    return "outline" as const;
  }

  return "default" as const;
}

function OrderItemRow({ order }: { order: Order }) {
  return (
    <div className="space-y-4">
      {order.items.map((item) => (
        <div
          key={`${item.sourceId}-${item.title}`}
          className="flex flex-col gap-4 rounded-2xl border border-line bg-surface-soft p-4 sm:flex-row"
        >
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
            {item.thumbnail ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.thumbnail} alt={item.title} className="h-full w-full object-cover" />
            ) : (
              <span className="text-xs text-muted-foreground">No image</span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="font-medium text-foreground">{item.title}</div>
              <Badge variant="outline">{titleCase(item.itemType)}</Badge>
              {item.variantLabel ? <Badge variant="outline">Colour: {item.variantLabel}</Badge> : null}
              {item.fulfillmentType === "pre_order" ? <Badge variant="outline">PRE-ORDER</Badge> : null}
            </div>
            {item.variantSku ? (
              <p className="text-xs text-muted-foreground">SKU: {item.variantSku}</p>
            ) : null}
            {item.fulfillmentType === "pre_order" ? (
              <p className="text-sm text-muted-foreground">
                Expected arrival: {formatArrivalDate(item.preOrderSnapshot?.expectedArrivalDate)}
              </p>
            ) : null}
            <div className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-3">
              <div>Quantity: {item.quantity}</div>
              <div>Unit: {formatCurrency(item.price)}</div>
              <div>Line total: {formatCurrency(item.price * item.quantity)}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Compact status history timeline shown inside the admin order detail card. */
function StatusHistoryTimeline({ history }: { history: Order["statusHistory"] }) {
  if (!history || history.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No status history available.</p>
    );
  }

  return (
    <ol className="space-y-3">
      {[...history].reverse().map((entry, index) => {
        const style = ORDER_STATUS_STYLES[entry.status as OrderStatus];
        // Prefer the resolved human-readable name; fall back to "Admin" so a
        // raw ObjectId is never shown even for records created before resolution
        // was added or if the admin account has since been deleted.
        const actorLabel = entry.resolvedActorName ?? (entry.changedBy ? "Admin" : null);

        return (
          <li key={index} className="flex items-start gap-3">
            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${style?.surface ?? "bg-muted"}`}>
              <Check className={`h-3.5 w-3.5 ${style?.text ?? "text-muted-foreground"}`} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className={`text-sm font-semibold ${style?.text ?? "text-foreground"}`}>
                  {style?.label ?? titleCase(entry.status)}
                </span>
                {actorLabel ? (
                  <span className="flex items-baseline gap-1 text-xs text-muted-foreground">
                    by {actorLabel}
                    <span className="inline-flex items-center rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium leading-none text-muted-foreground">
                      Admin
                    </span>
                  </span>
                ) : null}
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3 shrink-0" />
                {formatDate(entry.timestamp)}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id ?? "";
  const { data: order, isLoading, isError, error } = useOrder(orderId);
  const updateMutation = useUpdateOrderStatus(orderId);
  const [draftStatus, setDraftStatus] = useState<OrderStatus | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [showCancelDialog, setShowCancelDialog] = useState(false);

  const currentStatus = order?.orderStatus ?? "pending";
  const selectedStatus = draftStatus ?? currentStatus;

  const isReturnWorkflow = RETURN_LIFECYCLE_STATUSES.includes(currentStatus as OrderStatus);
  const nextGenericStatuses = allowedNextOrderStatuses(currentStatus as OrderStatus).filter(
    (status) =>
      !RETURN_LIFECYCLE_STATUSES.includes(status) &&
      !(isReturnWorkflow && status === "delivered"),
  );
  const ORDER_STATUS_OPTIONS: StatusSelectOption[] = [currentStatus, ...nextGenericStatuses]
    .filter((status, index, all) => all.indexOf(status) === index)
    .map((status) => ({
      value: status,
      label: ORDER_STATUS_STYLES[status].label,
    }));

  const isTerminal = order ? allowedNextOrderStatuses(currentStatus as OrderStatus).length === 0 : false;
  const canUpdateGenericStatus = !isTerminal && nextGenericStatuses.length > 0;

  async function commitStatusUpdate(status: OrderStatus) {
    if (!order) return;
    setSuccessMessage(null);
    setUpdateError(null);

    try {
      await updateMutation.mutateAsync(status);
      setDraftStatus(null);
      setSuccessMessage("Order status updated successfully.");
    } catch (requestError) {
      const message = formatApiError(requestError, "Unable to update the order status.");
      setUpdateError(message);
    }
  }

  async function handleUpdateStatus() {
    if (selectedStatus === "cancelled") {
      setShowCancelDialog(true);
      return;
    }

    await commitStatusUpdate(selectedStatus as OrderStatus);
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="px-5 py-10 text-sm text-muted-foreground">Loading order...</CardContent>
      </Card>
    );
  }

  if (isError) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;

    if (status === 404) {
      return (
        <EmptyState
          title="Order not found"
          description="The requested order could not be found in the admin order list."
        />
      );
    }

    return (
      <EmptyState
        title="Unable to load order"
        description={error.message || "The order API returned an error."}
      />
    );
  }

  if (!order) {
    return (
      <EmptyState
        title="Order not found"
        description="The requested order could not be found in the admin order list."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={order.orderNumber}
        description={`Created ${formatDate(order.createdAt)}`}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.6fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Order Information</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Order number</div>
                <div className="mt-2 font-medium">{order.orderNumber}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Created date</div>
                <div className="mt-2 font-medium">{formatDate(order.createdAt)}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Current status</div>
                <div className="mt-2">
                  <Badge variant={getStatusVariant(order.orderStatus)}>
                    {titleCase(order.orderStatus)}
                  </Badge>
                </div>
              </div>
              {order.containsPreOrder ? (
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Expected availability</div>
                  <div className="mt-2 font-medium">{formatArrivalDate(order.expectedReadinessDate)}</div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Status History Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>Status History</CardTitle>
            </CardHeader>
            <CardContent>
              <StatusHistoryTimeline history={order.statusHistory} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <CardContent>
              <OrderItemRow order={order} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payment</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Payment method</div>
                <div className="mt-2 font-medium">{titleCase(order.paymentMethod)}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Payment status</div>
                <div className="mt-2">
                  <Badge variant={getStatusVariant(order.paymentStatus)}>
                    {titleCase(order.paymentStatus)}
                  </Badge>
                </div>
              </div>
              <div className="sm:col-span-2 text-sm text-muted-foreground">
                Payment status is read-only in this build because the order flow is COD-only.
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Status Update</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!canUpdateGenericStatus ? (
                <p className="text-sm leading-6 text-muted-foreground">
                  {currentStatus === "delivered"
                    ? "This order has been delivered. Fulfilment is complete; use Return & Refund below if the customer requests a return or replacement."
                    : currentStatus === "returned" || currentStatus === "return_requested" || currentStatus === "return_approved"
                      ? "This order is in the return workflow. Use the Return & Refund actions below."
                      : `This order is in a terminal state (${ORDER_STATUS_STYLES[currentStatus as OrderStatus]?.label ?? currentStatus}) and cannot be updated further.`}
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Order status</label>
                    <StatusSelect
                      value={selectedStatus}
                      options={ORDER_STATUS_OPTIONS}
                      onChange={(next) => setDraftStatus(next as OrderStatus)}
                      disabled={updateMutation.isPending}
                    />
                  </div>

                  <Button
                    type="button"
                    className="w-full"
                    onClick={() => void handleUpdateStatus()}
                    disabled={updateMutation.isPending || selectedStatus === currentStatus}
                  >
                    {updateMutation.isPending ? "Updating..." : "Update Status"}
                  </Button>
                </>
              )}

              {successMessage ? (
                <div className="rounded-2xl border border-success-border bg-success-soft px-4 py-3 text-sm text-success">
                  {successMessage}
                </div>
              ) : null}

              {updateError ? (
                <div className="rounded-2xl border border-warning-border bg-surface-soft px-4 py-3 text-sm text-warning">
                  {updateError}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <OrderReturnCard order={order} />

          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Name</div>
                <div className="mt-2 font-medium">{order.customer.name}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Phone</div>
                <div className="mt-2 font-medium">{order.customer.phone || "—"}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Email</div>
                <div className="mt-2 break-words font-medium">{order.customer.email || "—"}</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Shipping</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Zone</div>
                <div className="mt-2 font-medium">
                  {formatShippingZone(order.shipping?.zone ?? order.shippingAddress.deliveryZone)}
                </div>
              </div>
              {order.shippingAddress.division || order.shippingAddress.district ? (
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">District</div>
                  <div className="mt-2 font-medium">
                    {[order.shippingAddress.district, order.shippingAddress.division].filter(Boolean).join(", ")}
                  </div>
                </div>
              ) : null}
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Area</div>
                <div className="mt-2 font-medium">{order.shippingAddress.area}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Full address</div>
                <div className="mt-2 font-medium leading-6">{order.shippingAddress.address}</div>
              </div>
              {order.shippingAddress.landmark ? (
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Landmark</div>
                  <div className="mt-2 font-medium leading-6">{order.shippingAddress.landmark}</div>
                </div>
              ) : null}
              {order.shipping ? (
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Estimate</div>
                  <div className="mt-2 font-medium">
                    {order.shipping.estimatedMinDays}-{order.shipping.estimatedMaxDays} business days
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Items subtotal</span>
                <span className="font-medium">{formatCurrency(order.itemsTotal)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Shipping fee</span>
                <span className="font-medium">
                  {order.shipping?.isFreeDelivery ? "FREE" : formatCurrency(order.shippingFee)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3 text-base">
                <span className="font-medium">Total amount</span>
                <span className="font-semibold">{formatCurrency(order.totalAmount)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Cancellation confirmation dialog */}
      <ConfirmDialog
        open={showCancelDialog}
        title="Cancel this order?"
        description={`Order ${order.orderNumber} will be permanently cancelled. Stock will be restored and any applied coupon usage will be released. This cannot be undone.`}
        confirmLabel="Yes, cancel order"
        confirmVariant="destructive"
        onConfirm={async () => {
          setShowCancelDialog(false);
          await commitStatusUpdate("cancelled");
        }}
        onCancel={() => {
          setShowCancelDialog(false);
          setDraftStatus(null);
        }}
      />
    </div>
  );
}
