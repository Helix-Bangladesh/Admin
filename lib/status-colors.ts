import { ORDER_STATUSES, type OrderStatus } from "@/lib/types/order";

/**
 * The admin's status palette, in one place.
 *
 * There were three definitions before this, and they disagreed. `getStatusBadgeClass` in
 * `components/status-badge.tsx` gave `processing` AND `shipped` the same blue, while a
 * private `ORDER_STATUS_STYLES` object on the dashboard page gave shipped its own purple,
 * and the order detail page rendered its status control with a plain unstyled `<select>`.
 * A colour that marks two different statuses marks neither — which is exactly the scanning
 * problem this module removes.
 *
 * The five order statuses use the conventional semantic set: amber, blue, purple, green,
 * red. Every other label the badge has to colour (media states, stock states, review
 * states) is mapped to the nearest of those tones by the word rules at the bottom, so
 * there is still only one palette on screen.
 */

/**
 * The raw class names, one entry per tone.
 *
 * `dot` / `text` / `surface` are written as whole literal strings because that is what
 * Tailwind has to see to emit them. Only `chip` is derived, and it is derived from these
 * literals rather than written out again, so the two can never drift apart.
 */
const PALETTE = {
  amber: { dot: "bg-yellow-500", text: "text-yellow-700", surface: "bg-yellow-50" },
  blue: { dot: "bg-blue-500", text: "text-blue-700", surface: "bg-blue-50" },
  purple: { dot: "bg-purple-500", text: "text-purple-700", surface: "bg-purple-50" },
  green: { dot: "bg-green-500", text: "text-green-700", surface: "bg-green-50" },
  red: { dot: "bg-red-500", text: "text-red-700", surface: "bg-red-50" },
  /** The fallback for a label no rule recognises. Unchanged from the original default. */
  pink: { dot: "bg-pink-500", text: "text-pink-700", surface: "bg-pink-50" },
} as const;

export type StatusToneName = keyof typeof PALETTE;

export type StatusTone = {
  /** Solid bullet, for a legend row or a dropdown option. */
  dot: string;
  /** The label colour on its own, for a trigger that sits on a white surface. */
  text: string;
  /** The pale surface on its own. */
  surface: string;
  /** `surface` + `text`, for a chip or a full-width option row. */
  chip: string;
};

const buildTone = (name: StatusToneName): StatusTone => {
  const entry = PALETTE[name];

  return { dot: entry.dot, text: entry.text, surface: entry.surface, chip: `${entry.surface} ${entry.text}` };
};

export const STATUS_TONES: Record<StatusToneName, StatusTone> = {
  amber: buildTone("amber"),
  blue: buildTone("blue"),
  purple: buildTone("purple"),
  green: buildTone("green"),
  red: buildTone("red"),
  pink: buildTone("pink"),
};

/**
 * The five order statuses, each with its own colour and its display label.
 *
 * `satisfies Record<OrderStatus, ...>` is load bearing: adding a member to `ORDER_STATUSES`
 * becomes a type error here until it is given a colour, rather than a status that quietly
 * renders in the fallback pink.
 */
export const ORDER_STATUS_STYLES = {
  pending: { label: "Pending", ...STATUS_TONES.amber },
  confirmed: { label: "Confirmed", ...STATUS_TONES.blue },
  processing: { label: "Processing", ...STATUS_TONES.purple },
  shipped: { label: "Shipped", ...STATUS_TONES.pink },
  delivered: { label: "Delivered", ...STATUS_TONES.green },
  cancelled: { label: "Cancelled", ...STATUS_TONES.red },
} satisfies Record<OrderStatus, StatusTone & { label: string }>;

/** The display label for an order status. */
export function orderStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_STYLES[status].label;
}

/**
 * The tone for an arbitrary status label.
 *
 * The order of these branches is preserved from the helper this replaces and it is load
 * bearing: several of the words contain others — "in stock" / "out of stock", "paid" /
 * "unpaid", "active" / "inactive" — so every negative form is tested before its positive
 * one. Reordering them silently recolours statuses without changing any output they are
 * currently checked against.
 */
export function getStatusTone(label: string): StatusTone {
  const normalized = label.toLowerCase().replace(/_/g, " ");

  // Exact match first, so the five order statuses come from `ORDER_STATUS_STYLES` and
  // cannot be caught by a broader word rule below.
  const exact = ORDER_STATUSES.find((status) => status === normalized);
  if (exact) {
    return ORDER_STATUS_STYLES[exact];
  }

  if (
    normalized.includes("cancelled") ||
    normalized.includes("failed") ||
    normalized.includes("rejected") ||
    normalized.includes("out of stock") ||
    normalized.includes("inactive")
  ) {
    return STATUS_TONES.red;
  }

  if (
    normalized.includes("pending") ||
    normalized.includes("low stock") ||
    normalized.includes("unpaid")
  ) {
    return STATUS_TONES.amber;
  }

  if (normalized.includes("shipped")) {
    return STATUS_TONES.pink;
  }

  if (
    normalized.includes("processing") ||
    normalized.includes("confirmed") ||
    normalized.includes("uploaded") ||
    normalized.includes("queued") ||
    normalized.includes("optimizing")
  ) {
    return STATUS_TONES.blue;
  }

  if (
    normalized.includes("delivered") ||
    normalized.includes("paid") ||
    normalized.includes("approved") ||
    normalized.includes("in stock") ||
    normalized.includes("active") ||
    normalized.includes("saved") ||
    normalized.includes("main")
  ) {
    return STATUS_TONES.green;
  }

  return STATUS_TONES.pink;
}

/**
 * The chip classes for a status label — the badge, and each row of the status dropdown.
 *
 * This is the single definition that `getStatusBadgeClass` used to be.
 */
export function getStatusChipClass(label: string): string {
  return getStatusTone(label).chip;
}
