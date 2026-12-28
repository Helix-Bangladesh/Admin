"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { customerService } from "@/services/customer.service";
import type { CustomerListFilters, CustomerResponse, CustomersResponse } from "@/lib/types/customer";

export function useCustomers(filters: CustomerListFilters) {
  return useQuery<CustomersResponse, Error>({
    queryKey: ["admin-customers", filters.search ?? "", filters.page, filters.limit],
    queryFn: () => customerService.getCustomers(filters),
    placeholderData: keepPreviousData,
  });
}

export function useCustomer(id: string) {
  return useQuery<CustomerResponse, Error>({
    queryKey: ["admin-customer", id],
    queryFn: () => customerService.getCustomer(id),
    enabled: Boolean(id),
  });
}
