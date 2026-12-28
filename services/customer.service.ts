import { api } from "@/lib/api";
import type { CustomerListFilters, CustomerResponse, CustomersResponse } from "@/lib/types/customer";

function buildParams(filters: CustomerListFilters) {
  const params: Record<string, string> = {
    page: String(filters.page),
    limit: String(filters.limit),
  };

  if (filters.search) {
    params.search = filters.search;
  }

  return params;
}

export const customerService = {
  async getCustomers(filters: CustomerListFilters): Promise<CustomersResponse> {
    const response = await api.get<CustomersResponse>("/admin/customers", {
      params: buildParams(filters),
    });

    return response.data;
  },

  async getCustomer(id: string): Promise<CustomerResponse> {
    const response = await api.get<CustomerResponse>(`/admin/customers/${id}`);
    return response.data;
  },
};
