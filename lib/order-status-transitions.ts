import type { OrderStatus } from "@/lib/types/order";

/**
 * Client-side mirror of the backend's allowed status transition matrix.
 *
 * Used to restrict the admin's status dropdown to only legal next states,
 * so the UI never offers a transition the server would reject.
 *
 * This must be kept in sync with the backend's
 * `src/order/order-status-transitions.ts`. The server remains the authority —
 * an out-of-sync client gets a 400 `INVALID_STATUS_TRANSITION` and surfaces
 * the error in the UI.
 *
 * ```
 *   pending    → confirmed | cancelled
 *   confirmed  → processing | cancelled
 *   processing → shipped   | cancelled
 *   shipped    → delivered
 *   delivered  → (terminal)
 *   cancelled  → (terminal)
 * ```
 */
const ALLOWED_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

/**
 * The legal next statuses from `current`, in workflow order.
 *
 * Returns an empty array for terminal statuses (delivered, cancelled).
 */
export function allowedNextOrderStatuses(current: OrderStatus): readonly OrderStatus[] {
  return ALLOWED_TRANSITIONS[current] ?? [];
}

/** True when the status has no legal outgoing transitions. */
export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return allowedNextOrderStatuses(status).length === 0;
}
