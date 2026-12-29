import { api } from "@/lib/api";
import type {
  Order,
  OrderListFilters,
  OrderResponse,
  OrderReturnActionPayload,
  OrderStatusUpdatePayload,
  OrdersResponse,
} from "@/lib/types/order";

function buildParams(filters: OrderListFilters) {
  const params: Record<string, string> = {
    page: String(filters.page),
    limit: String(filters.limit),
  };

  if (filters.search) params.search = filters.search;
  if (filters.orderStatus) params.orderStatus = filters.orderStatus;
  if (filters.paymentStatus) params.paymentStatus = filters.paymentStatus;
  if (filters.fulfillment) params.fulfillment = filters.fulfillment;

  return params;
}

export const orderService = {
  async getOrders(filters: OrderListFilters): Promise<OrdersResponse> {
    const response = await api.get<OrdersResponse>("/admin/orders", {
      params: buildParams(filters),
    });
    return response.data;
  },

  async getOrder(id: string): Promise<Order> {
    const response = await api.get<OrderResponse>(`/admin/orders/${id}`);
    return response.data.order;
  },

  async updateOrderStatus(id: string, payload: OrderStatusUpdatePayload): Promise<Order> {
    const response = await api.patch<OrderResponse>(`/admin/orders/${id}/status`, payload);
    return response.data.order;
  },

  async updateReturn(id: string, payload: OrderReturnActionPayload): Promise<Order> {
    const response = await api.patch<OrderResponse>(`/admin/orders/${id}/return`, payload);
    return response.data.order;
  },
};
