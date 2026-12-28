"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orderService } from "@/services/order.service";
import type { OrderListFilters, OrdersResponse, OrderStatus, Order } from "@/lib/types/order";
import { INVENTORY_QUERY_KEY } from "@/hooks/use-inventory";
import { ADMIN_DASHBOARD_SUMMARY_QUERY_KEY } from "@/hooks/use-dashboard";

export function useOrders(filters: OrderListFilters) {
  return useQuery<OrdersResponse, Error>({
    queryKey: [
      "admin-orders",
      filters.search ?? "",
      filters.orderStatus ?? "",
      filters.paymentStatus ?? "",
      filters.fulfillment ?? "",
      filters.page,
      filters.limit,
    ],
    queryFn: () => orderService.getOrders(filters),
    placeholderData: keepPreviousData,
  });
}

export function useOrder(id: string) {
  return useQuery<Order, Error>({
    queryKey: ["admin-order", id],
    queryFn: () => orderService.getOrder(id),
    enabled: Boolean(id),
  });
}

export function useUpdateOrderStatus(orderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderStatus: OrderStatus) => orderService.updateOrderStatus(orderId, { orderStatus }),
    onSuccess: async (_result, orderStatus) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-order", orderId] });
      await queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      await queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY });
      if (orderStatus === "cancelled") {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
          queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
          queryClient.invalidateQueries({ queryKey: ["admin-combos"] }),
        ]);
      }
    },
  });
}
