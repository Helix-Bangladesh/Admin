"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { dashboardService } from "@/services/dashboard.service";
import type {
  AdminDashboardInventoryAttentionItem,
  AdminDashboardRecentOrder,
  AdminDashboardSummary,
} from "@/lib/types/admin-dashboard";
import type { OrderStatus } from "@/lib/types/order";

export const ADMIN_DASHBOARD_SUMMARY_QUERY_KEY = ["admin-dashboard-summary"] as const;

type DashboardData = {
  summaryQuery: UseQueryResult<AdminDashboardSummary, Error>;
  hasSummary: boolean;
  dashboardUnavailable: boolean;
  dashboardError: string | null;
  totalRevenue: number | null;
  totalOrders: number | null;
  totalProducts: number | null;
  lowStockCount: number | null;
  recentOrders: AdminDashboardRecentOrder[];
  inventoryAttention: AdminDashboardInventoryAttentionItem[];
  orderStatusCounts: Record<OrderStatus, number> | null;
  totalRevenueError: string | null;
  totalOrdersError: string | null;
  totalProductsError: string | null;
  lowStockError: string | null;
  recentOrdersError: string | null;
  inventoryError: string | null;
  orderStatusError: string | null;
};

export function useDashboardData(): DashboardData {
  const summaryQuery = useQuery<AdminDashboardSummary, Error>({
    queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY,
    queryFn: () => dashboardService.getSummary(),
  });

  const summary = summaryQuery.data ?? null;
  const dashboardUnavailable = summaryQuery.isError && !summary;
  const dashboardError = dashboardUnavailable ? summaryQuery.error?.message ?? null : null;

  return {
    summaryQuery,
    hasSummary: Boolean(summary),
    dashboardUnavailable,
    dashboardError,
    totalRevenue: summary?.completedRevenue ?? null,
    totalOrders: summary?.totalOrders ?? null,
    totalProducts: summary?.totalProducts ?? null,
    lowStockCount: summary?.lowStockCount ?? null,
    recentOrders: summary?.recentOrders ?? [],
    inventoryAttention: summary?.inventoryAttention ?? [],
    orderStatusCounts: summary?.orderStatusCounts ?? null,
    totalRevenueError: dashboardError,
    totalOrdersError: dashboardError,
    totalProductsError: dashboardError,
    lowStockError: dashboardError,
    recentOrdersError: dashboardError,
    inventoryError: dashboardError,
    orderStatusError: dashboardError,
  };
}
