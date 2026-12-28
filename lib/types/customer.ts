import type { OrderStatus, PaymentStatus } from "@/lib/types/order";

export type CustomerListItem = {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  joinedAt: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string | null;
};

export type CustomerSummary = {
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string | null;
};

export type CustomerOrderHistoryItem = {
  id: string;
  orderNumber: string;
  createdAt: string;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
};

export type Customer = {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  joinedAt: string;
};

export type CustomersResponse = {
  success: boolean;
  count: number;
  page: number;
  limit: number;
  totalPages: number;
  customers: CustomerListItem[];
};

export type CustomerResponse = {
  success: boolean;
  customer: Customer;
  summary: CustomerSummary;
  orders: CustomerOrderHistoryItem[];
};

export type CustomerListFilters = {
  search?: string;
  page: number;
  limit: number;
};
