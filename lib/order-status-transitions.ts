import type { OrderStatus } from "@/lib/types/order";

/**
 * Client-side mirror of the backend's allowed status transition matrix.
 * The server remains the authority — an out-of-sync client gets a 400.
 *
 * Return lifecycle transitions are driven by the dedicated Return Management
 * actions, not the generic fulfilment dropdown.
 */
const ALLOWED_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["return_requested"],
  return_requested: ["return_approved", "returned", "delivered"],
  return_approved: ["returned", "delivered"],
  returned: ["refunded", "delivered"],
  refunded: [],
  cancelled: [],
};

export const RETURN_LIFECYCLE_STATUSES: readonly OrderStatus[] = [
  "return_requested",
  "return_approved",
  "returned",
  "refunded",
];

/**
 * The legal next statuses from `current`, in workflow order.
 * Returns an empty array for terminal statuses (refunded, cancelled).
 */
export function allowedNextOrderStatuses(current: OrderStatus): readonly OrderStatus[] {
  return ALLOWED_TRANSITIONS[current] ?? [];
}

/** True when the status has no legal outgoing transitions. */
export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return allowedNextOrderStatuses(status).length === 0;
}
