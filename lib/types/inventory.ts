export type InventorySettings = {
  singletonKey: "inventory_settings";
  defaultLowStockThreshold: number;
};

export type InventoryItemType = "product" | "combo";

export type InventoryTransactionType =
  | "STOCK_IN"
  | "STOCK_OUT"
  | "ORDER_DEDUCTION"
  | "CANCELLATION_RESTORATION"
  | "RETURN_RESTORATION"
  | "REPLACEMENT_DEDUCTION"
  | "MANUAL_ADJUSTMENT"
  | "DAMAGED"
  | "LOST"
  | "RESTOCK";

export type InventoryActorRole = "admin" | "customer" | "system";

export type InventoryReferenceType = "order" | "catalog_editor" | "manual";

/** One immutable row of the inventory ledger. */
export type InventoryTransaction = {
  id: string;
  itemId: string;
  itemType: InventoryItemType;
  transactionType: InventoryTransactionType;
  quantityChange: number;
  previousQuantity: number;
  newQuantity: number;
  reason?: string;
  note?: string;
  referenceType?: InventoryReferenceType;
  referenceId?: string;
  performedBy?: string;
  performedById?: string;
  performedByRole?: InventoryActorRole;
  itemName: string;
  performedByName?: string;
  createdAt: string;
  updatedAt?: string;
};

export type InventoryTransactionListResult = {
  items: InventoryTransaction[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type InventoryItemSnapshot = {
  itemId: string;
  itemType: InventoryItemType;
  name: string;
  slug?: string;
  stock: number;
  lowStockThreshold: number;
  effectiveLowStockThreshold: number;
  stockStatus: string;
  availabilityMode: "in_stock" | "pre_order";
  price: number;
};

export type InventoryMovement = {
  itemId: string;
  itemType: InventoryItemType;
  previousQuantity: number;
  quantityChange: number;
  newQuantity: number;
  transactionType: InventoryTransactionType;
};

export type InventoryActionResponse = {
  success: boolean;
  message: string;
  movement: InventoryMovement;
  item: InventoryItemSnapshot;
};

/** Manual stock operations an admin can trigger directly. */
export type InventoryManualAction =
  | "stock-in"
  | "restock"
  | "stock-out"
  | "damaged"
  | "lost"
  | "adjust";

export type InventoryTransactionQuery = {
  itemType?: InventoryItemType;
  itemId?: string;
  transactionType?: InventoryTransactionType;
  performedBy?: string;
  from?: string;
  to?: string;
  sort?: "newest" | "oldest";
  page?: number;
  limit?: number;
};

export const INVENTORY_TRANSACTION_LABELS: Record<InventoryTransactionType, string> = {
  STOCK_IN: "Stock In",
  STOCK_OUT: "Stock Out",
  ORDER_DEDUCTION: "Order Deduction",
  CANCELLATION_RESTORATION: "Cancellation Restore",
  RETURN_RESTORATION: "Return Restore",
  REPLACEMENT_DEDUCTION: "Replacement Dispatch",
  MANUAL_ADJUSTMENT: "Manual Adjustment",
  DAMAGED: "Damaged",
  LOST: "Lost",
  RESTOCK: "Restock",
};

export const INVENTORY_TRANSACTION_TYPES: InventoryTransactionType[] = [
  "STOCK_IN",
  "STOCK_OUT",
  "ORDER_DEDUCTION",
  "CANCELLATION_RESTORATION",
  "RETURN_RESTORATION",
  "REPLACEMENT_DEDUCTION",
  "MANUAL_ADJUSTMENT",
  "DAMAGED",
  "LOST",
  "RESTOCK",
];

/** Pill colours, mirrored from the shared status badge palette. */
export function getInventoryTransactionClass(transactionType: InventoryTransactionType): string {
  switch (transactionType) {
    case "STOCK_IN":
    case "RESTOCK":
    case "CANCELLATION_RESTORATION":
    case "RETURN_RESTORATION":
      return "bg-success-soft text-success";
    case "DAMAGED":
    case "LOST":
      return "bg-accent-pale text-accent-dark";
    case "STOCK_OUT":
    case "MANUAL_ADJUSTMENT":
      return "bg-warning-soft text-warning";
    default:
      return "bg-info-soft text-info";
  }
}

export function formatStockChange(quantityChange: number): string {
  return quantityChange > 0 ? `+${quantityChange}` : String(quantityChange);
}

export const INVENTORY_MANUAL_ACTIONS: Array<{
  action: InventoryManualAction;
  label: string;
  description: string;
  /** Amount is a delta (quantity) rather than an absolute target. */
  isDelta: boolean;
  /** Stock direction, used for the review copy in the dialog. */
  direction: "increase" | "decrease";
  quantityLabel: string;
  defaultReason: string;
}> = [
    {
      action: "stock-in",
      label: "Stock In",
      description: "Add newly received sellable inventory.",
      isDelta: true,
      direction: "increase",
      quantityLabel: "Quantity received",
      defaultReason: "New inventory received",
    },
    {
      action: "restock",
      label: "Restock",
      description: "Record a supplier restock for an existing line.",
      isDelta: true,
      direction: "increase",
      quantityLabel: "Quantity restocked",
      defaultReason: "Supplier restock received",
    },
    {
      action: "stock-out",
      label: "Stock Out",
      description: "Remove stock from availability without a customer order.",
      isDelta: true,
      direction: "decrease",
      quantityLabel: "Quantity removed",
      defaultReason: "Stock removed from availability",
    },
    {
      action: "adjust",
      label: "Adjust to counted stock",
      description: "Correct the recorded stock to the physically counted quantity.",
      isDelta: false,
      direction: "increase",
      quantityLabel: "Counted stock",
      defaultReason: "Manual stock correction",
    },
    {
      action: "damaged",
      label: "Damaged",
      description: "Write off stock that was damaged and cannot be sold.",
      isDelta: true,
      direction: "decrease",
      quantityLabel: "Quantity damaged",
      defaultReason: "Damaged stock written off",
    },
    {
      action: "lost",
      label: "Lost",
      description: "Write off stock that is missing or unaccounted for.",
      isDelta: true,
      direction: "decrease",
      quantityLabel: "Quantity lost",
      defaultReason: "Stock reported lost or missing",
    },
  ];

export const getInventoryManualAction = (action: InventoryManualAction) =>
  INVENTORY_MANUAL_ACTIONS.find((entry) => entry.action === action);

