export type InventoryStockStatus = "In Stock" | "Low Stock" | "Out of Stock";
export function getInventoryStockStatus(stock: number, effectiveLowStockThreshold: number): InventoryStockStatus {
  if (stock <= 0) {
    return "Out of Stock";
  }

  if (stock <= effectiveLowStockThreshold) {
    return "Low Stock";
  }

  return "In Stock";
}

export function isLowOrOutOfStock(stock: number, effectiveLowStockThreshold: number): boolean {
  return getInventoryStockStatus(stock, effectiveLowStockThreshold) !== "In Stock";
}
