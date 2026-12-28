import { api } from "@/lib/api";

export type PreOrderStatus = "new" | "contacted" | "confirmed" | "cancelled";

export type PreOrder = {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  product: string;
  quantity: number;
  note?: string;
  status: PreOrderStatus;
  createdAt: string;
};

export type PreOrderPage = {
  items: PreOrder[];
  total: number;
  page: number;
  totalPages: number;
};

export const preOrderService = {
  async list(status: PreOrderStatus | "all", page: number): Promise<PreOrderPage> {
    const response = await api.get<PreOrderPage>("/admin/pre-orders", {
      params: { page, limit: 20, ...(status === "all" ? {} : { status }) },
    });
    return response.data;
  },

  async updateStatus(id: string, status: PreOrderStatus): Promise<void> {
    await api.patch(`/admin/pre-orders/${id}/status`, { status });
  },
};
