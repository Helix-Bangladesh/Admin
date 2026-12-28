import type { OrderStatus } from "@/lib/types/order";

export type AdminDashboardOrderCustomer = {
  name: string;
  phone: string;
  email?: string;
};

export type AdminDashboardRecentOrder = {
  id: string;
  orderNumber: string;
  customer: AdminDashboardOrderCustomer;
  createdAt?: string;
  totalAmount: number;
  paymentStatus: "pending" | "paid" | "failed";
  orderStatus: OrderStatus;
};

export type AdminDashboardInventoryAttentionItem = {
  id: string;
  itemType: "product" | "combo";
  title: string;
  stock: number;
  effectiveLowStockThreshold: number;
  stockStatus: "low_stock" | "out_of_stock";
  context: string;
};

export type AdminDashboardSummary = {
  success: boolean;
  totalOrders: number;
  totalProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  restockNeededCount: number;
  completedRevenue: number;
  orderStatusCounts: Record<OrderStatus, number>;
  recentOrders: AdminDashboardRecentOrder[];
  inventoryAttention: AdminDashboardInventoryAttentionItem[];
};
