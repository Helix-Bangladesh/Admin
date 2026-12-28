import { api } from "@/lib/api";
import type { AdminDashboardSummary } from "@/lib/types/admin-dashboard";

export const dashboardService = {
  async getSummary(): Promise<AdminDashboardSummary> {
    const response = await api.get<AdminDashboardSummary>("/admin/dashboard/summary");
    return response.data;
  },
};
